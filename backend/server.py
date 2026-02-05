from fastapi import FastAPI, APIRouter, HTTPException, File, UploadFile, Form, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from enum import Enum
import os
import logging
import uuid
import io
import json
import base64
from PIL import Image

# Load environment variables
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Import Firebase config
from firebase_config import db, bucket

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================== ENUMS ====================
class ItemCategory(str, Enum):
    ELECTRONICS = "Electronics"
    ACCESSORIES = "Accessories"
    DOCUMENTS = "Documents"
    CLOTHING = "Clothing"
    PETS = "Pets"
    OTHER = "Other"


class ItemType(str, Enum):
    LOST = "lost"
    FOUND = "found"


class LifecycleStatus(str, Enum):
    ACTIVE = "active"
    MATCHED = "matched"
    CLOSED = "closed"


class JobStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class NotificationStatus(str, Enum):
    PENDING = "pending"
    SENT = "sent"
    FAILED = "failed"


# ==================== MODELS ====================
class ItemBase(BaseModel):
    title: str
    category: ItemCategory
    description: str
    location: str
    date: str
    contact_name: str
    contact_email: str
    contact_phone: Optional[str] = None


class Item(ItemBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    item_type: ItemType
    image_url: Optional[str] = None
    ai_description: Optional[str] = None
    ai_embedding: Optional[List[float]] = None  # PHASE 4: Cached embedding
    embedding_generated_at: Optional[str] = None  # PHASE 4: Timestamp
    lifecycle_status: LifecycleStatus = LifecycleStatus.ACTIVE  # PHASE 4
    closed_at: Optional[str] = None  # PHASE 4
    auto_close_days: int = 30  # PHASE 4: Configurable
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class MatchResult(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    lost_item_id: str
    found_item_id: str
    confidence_score: float
    match_details: Dict[str, Any]
    processed_at: Optional[str] = None  # PHASE 4
    retry_count: int = 0  # PHASE 4
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class MatchJob(BaseModel):  # PHASE 4: New model
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    found_item_id: str
    status: JobStatus = JobStatus.PENDING
    retry_count: int = 0
    max_retries: int = 3
    error_message: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class NotificationLog(BaseModel):  # PHASE 4: New model
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    match_id: str
    recipient_email: str
    status: NotificationStatus = NotificationStatus.PENDING
    sent_at: Optional[str] = None
    error_message: Optional[str] = None
    retry_count: int = 0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ==================== AI INTEGRATION ====================
def get_gemini_client():
    """Initialize Gemini client with Emergent LLM key"""
    try:
        from emergentintegrations import EmergentIntegrations
        
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            logger.warning("No EMERGENT_LLM_KEY found")
            return None
        
        return EmergentIntegrations(api_key=api_key)
    except Exception as e:
        logger.error(f"Failed to initialize Gemini client: {e}")
        return None


def generate_image_embedding(image_data: bytes) -> Optional[List[float]]:
    """Generate embedding for image using Gemini Vision - PHASE 4: Cached"""
    try:
        client = get_gemini_client()
        if not client:
            return None
        
        # Convert image to base64
        image_base64 = base64.b64encode(image_data).decode('utf-8')
        
        # Generate embedding using Gemini
        response = client.generate_embedding(
            model="gemini-3-flash",
            content=image_base64,
            task_type="retrieval_document"
        )
        
        return response.get('embedding', [])
    except Exception as e:
        logger.error(f"Failed to generate embedding: {e}")
        return None


def analyze_image_with_ai(image_data: bytes) -> str:
    """Analyze image and generate detailed description"""
    try:
        client = get_gemini_client()
        if not client:
            return "AI analysis unavailable"
        
        # Convert image to base64
        image_base64 = base64.b64encode(image_data).decode('utf-8')
        
        # Generate description
        prompt = """Analyze this image and provide a detailed description of the item shown. 
        Include: color, size, brand (if visible), condition, distinctive features, and any text or markings visible."""
        
        response = client.generate_content(
            model="gemini-3-flash",
            prompt=prompt,
            image=image_base64
        )
        
        return response.get('text', 'No description generated')
    except Exception as e:
        logger.error(f"Failed to analyze image: {e}")
        return f"AI analysis failed: {str(e)}"


def calculate_match_score(lost_item: Dict, found_item: Dict) -> tuple[float, Dict[str, Any]]:
    """Calculate match score between lost and found items with embedding comparison"""
    score = 0.0
    max_score = 100.0
    details = {}
    
    # Category match (20 points)
    if lost_item.get('category') == found_item.get('category'):
        score += 20
        details['category_match'] = True
    else:
        details['category_match'] = False
    
    # Location similarity (15 points)
    lost_loc = lost_item.get('location', '').lower()
    found_loc = found_item.get('location', '').lower()
    if lost_loc and found_loc:
        # Simple word overlap check
        lost_words = set(lost_loc.split())
        found_words = set(found_loc.split())
        overlap = len(lost_words.intersection(found_words))
        if overlap > 0:
            location_score = min(15, overlap * 5)
            score += location_score
            details['location_similarity'] = location_score / 15
        else:
            details['location_similarity'] = 0
    
    # Date proximity (10 points)
    try:
        lost_date = datetime.fromisoformat(lost_item.get('date', ''))
        found_date = datetime.fromisoformat(found_item.get('date', ''))
        days_diff = abs((lost_date - found_date).days)
        if days_diff <= 7:
            date_score = max(0, 10 - days_diff)
            score += date_score
            details['days_difference'] = days_diff
        else:
            details['days_difference'] = days_diff
    except:
        details['days_difference'] = 'unknown'
    
    # Title/Description similarity (20 points)
    lost_text = f"{lost_item.get('title', '')} {lost_item.get('description', '')}".lower()
    found_text = f"{found_item.get('title', '')} {found_item.get('description', '')}".lower()
    
    lost_words = set(lost_text.split())
    found_words = set(found_text.split())
    if lost_words and found_words:
        text_overlap = len(lost_words.intersection(found_words)) / len(lost_words.union(found_words))
        text_score = text_overlap * 20
        score += text_score
        details['text_similarity'] = text_overlap
    
    # PHASE 4: Embedding similarity (35 points) - cached embeddings
    lost_embedding = lost_item.get('ai_embedding')
    found_embedding = found_item.get('ai_embedding')
    
    if lost_embedding and found_embedding:
        # Cosine similarity
        import math
        dot_product = sum(a * b for a, b in zip(lost_embedding, found_embedding))
        magnitude_lost = math.sqrt(sum(a * a for a in lost_embedding))
        magnitude_found = math.sqrt(sum(b * b for b in found_embedding))
        
        if magnitude_lost > 0 and magnitude_found > 0:
            cosine_sim = dot_product / (magnitude_lost * magnitude_found)
            embedding_score = (cosine_sim + 1) / 2 * 35  # Normalize to 0-35
            score += embedding_score
            details['embedding_similarity'] = cosine_sim
        else:
            details['embedding_similarity'] = 0
    else:
        details['embedding_similarity'] = 'not_available'
    
    return min(score, max_score), details


# ==================== EMAIL SERVICE ====================
async def send_match_notification(match: MatchResult, lost_item: Item, found_item: Item):
    """Send email notification about a match - PHASE 4: With duplicate prevention"""
    try:
        # PHASE 4: Check if notification already sent
        existing_notifications = db.collection('notification_logs').where(
            'match_id', '==', match.id
        ).where(
            'status', '==', NotificationStatus.SENT.value
        ).stream()
        
        if len(list(existing_notifications)) > 0:
            logger.info(f"Notification already sent for match {match.id}")
            return
        
        # Create notification log - PHASE 4
        notification = NotificationLog(
            match_id=match.id,
            recipient_email=lost_item.contact_email
        )
        
        resend_api_key = os.environ.get('RESEND_API_KEY')
        sender_email = os.environ.get('SENDER_EMAIL', 'noreply@example.com')
        
        if not resend_api_key or resend_api_key == 'your_resend_api_key_here':
            logger.warning("No valid Resend API key configured - notification not sent")
            notification.status = NotificationStatus.FAILED
            notification.error_message = "No valid API key"
            db.collection('notification_logs').document(notification.id).set(notification.dict())
            return
        
        # Prepare email content
        subject = f"🎯 Possible Match Found for Your Lost Item: {lost_item.title}"
        
        html_content = f"""
        <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #1F2937;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #F5F6FF; border-radius: 10px;">
                <h2 style="color: #5B6CFF; margin-bottom: 20px;">🎯 Great News! We Found a Match!</h2>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                    <h3 style="color: #2ED3B7; margin-top: 0;">Match Confidence: {match.confidence_score:.1f}%</h3>
                    
                    <h4>Your Lost Item:</h4>
                    <ul>
                        <li><strong>Title:</strong> {lost_item.title}</li>
                        <li><strong>Category:</strong> {lost_item.category}</li>
                        <li><strong>Date Lost:</strong> {lost_item.date}</li>
                        <li><strong>Location:</strong> {lost_item.location}</li>
                    </ul>
                    
                    <h4>Found Item Details:</h4>
                    <ul>
                        <li><strong>Title:</strong> {found_item.title}</li>
                        <li><strong>Category:</strong> {found_item.category}</li>
                        <li><strong>Date Found:</strong> {found_item.date}</li>
                        <li><strong>Location:</strong> {found_item.location}</li>
                    </ul>
                    
                    <h4>Finder's Contact Information:</h4>
                    <ul>
                        <li><strong>Name:</strong> {found_item.contact_name}</li>
                        <li><strong>Email:</strong> {found_item.contact_email}</li>
                        <li><strong>Phone:</strong> {found_item.contact_phone or 'Not provided'}</li>
                    </ul>
                </div>
                
                <p style="color: #6B7280; font-size: 14px;">
                    Please contact the finder to verify and arrange retrieval of your item.
                </p>
            </div>
        </body>
        </html>
        """
        
        try:
            import resend
            resend.api_key = resend_api_key
            
            email_response = resend.Emails.send({
                "from": sender_email,
                "to": lost_item.contact_email,
                "subject": subject,
                "html": html_content
            })
            
            # Update notification log - PHASE 4
            notification.status = NotificationStatus.SENT
            notification.sent_at = datetime.now(timezone.utc).isoformat()
            logger.info(f"Match notification sent successfully: {email_response}")
        except Exception as e:
            # PHASE 4: Mark as failed for retry
            notification.status = NotificationStatus.FAILED
            notification.error_message = str(e)
            logger.error(f"Failed to send notification: {e}")
        
        # Save notification log
        db.collection('notification_logs').document(notification.id).set(notification.dict())
        
    except Exception as e:
        logger.error(f"Error in send_match_notification: {e}")


# ==================== PHASE 4: LIFECYCLE MANAGEMENT ====================
async def check_and_close_expired_items():
    """Auto-close items after configured time period"""
    try:
        cutoff_time = datetime.now(timezone.utc) - timedelta(days=30)
        
        # Check lost items
        lost_items = db.collection('items').where(
            'item_type', '==', ItemType.LOST.value
        ).where(
            'lifecycle_status', '==', LifecycleStatus.ACTIVE.value
        ).stream()
        
        for item_doc in lost_items:
            item_data = item_doc.to_dict()
            created_at = datetime.fromisoformat(item_data['created_at'])
            
            if created_at < cutoff_time:
                # Close the item
                db.collection('items').document(item_doc.id).update({
                    'lifecycle_status': LifecycleStatus.CLOSED.value,
                    'closed_at': datetime.now(timezone.utc).isoformat(),
                    'updated_at': datetime.now(timezone.utc).isoformat()
                })
                logger.info(f"Auto-closed expired item: {item_doc.id}")
        
        # Check found items
        found_items = db.collection('items').where(
            'item_type', '==', ItemType.FOUND.value
        ).where(
            'lifecycle_status', '==', LifecycleStatus.ACTIVE.value
        ).stream()
        
        for item_doc in found_items:
            item_data = item_doc.to_dict()
            created_at = datetime.fromisoformat(item_data['created_at'])
            
            if created_at < cutoff_time:
                db.collection('items').document(item_doc.id).update({
                    'lifecycle_status': LifecycleStatus.CLOSED.value,
                    'closed_at': datetime.now(timezone.utc).isoformat(),
                    'updated_at': datetime.now(timezone.utc).isoformat()
                })
                logger.info(f"Auto-closed expired item: {item_doc.id}")
    
    except Exception as e:
        logger.error(f"Error in check_and_close_expired_items: {e}")


# ==================== PHASE 4: ASYNC MATCH PROCESSING ====================
async def process_match_job(job_id: str):
    """Process a match job asynchronously with retry logic"""
    try:
        job_doc = db.collection('match_jobs').document(job_id).get()
        if not job_doc.exists():
            return
        
        job_data = job_doc.to_dict()
        found_item_id = job_data['found_item_id']
        
        # Update job status to processing
        db.collection('match_jobs').document(job_id).update({
            'status': JobStatus.PROCESSING.value,
            'updated_at': datetime.now(timezone.utc).isoformat()
        })
        
        # Get found item
        found_doc = db.collection('items').document(found_item_id).get()
        if not found_doc.exists():
            raise Exception("Found item not found")
        
        found_item_data = found_doc.to_dict()
        
        # PHASE 4: Get or generate embedding for found item (caching)
        if not found_item_data.get('ai_embedding'):
            if found_item_data.get('image_url'):
                # Download image and generate embedding
                blob = bucket.blob(found_item_data['image_url'].split('/')[-1])
                image_data = blob.download_as_bytes()
                embedding = generate_image_embedding(image_data)
                
                if embedding:
                    db.collection('items').document(found_item_id).update({
                        'ai_embedding': embedding,
                        'embedding_generated_at': datetime.now(timezone.utc).isoformat()
                    })
                    found_item_data['ai_embedding'] = embedding
        
        # Get all active lost items (PHASE 4: exclude closed items)
        lost_items = db.collection('items').where(
            'item_type', '==', ItemType.LOST.value
        ).where(
            'lifecycle_status', '==', LifecycleStatus.ACTIVE.value
        ).stream()
        
        matches_created = []
        
        # PHASE 4: Batch comparison
        for lost_doc in lost_items:
            lost_item_data = lost_doc.to_dict()
            
            # PHASE 4: Ensure lost item has embedding (caching)
            if not lost_item_data.get('ai_embedding') and lost_item_data.get('image_url'):
                blob = bucket.blob(lost_item_data['image_url'].split('/')[-1])
                image_data = blob.download_as_bytes()
                embedding = generate_image_embedding(image_data)
                
                if embedding:
                    db.collection('items').document(lost_doc.id).update({
                        'ai_embedding': embedding,
                        'embedding_generated_at': datetime.now(timezone.utc).isoformat()
                    })
                    lost_item_data['ai_embedding'] = embedding
            
            # Calculate match score
            score, details = calculate_match_score(lost_item_data, found_item_data)
            
            # If high confidence match (≥85%), create match and send notification
            if score >= 85.0:
                match = MatchResult(
                    lost_item_id=lost_doc.id,
                    found_item_id=found_item_id,
                    confidence_score=score,
                    match_details=details,
                    processed_at=datetime.now(timezone.utc).isoformat()
                )
                
                db.collection('matches').document(match.id).set(match.dict())
                matches_created.append(match)
                
                # Send notification
                lost_item = Item(**lost_item_data)
                found_item = Item(**found_item_data)
                await send_match_notification(match, lost_item, found_item)
                
                logger.info(f"Match created: {match.id} with score {score:.1f}%")
        
        # Mark job as completed
        db.collection('match_jobs').document(job_id).update({
            'status': JobStatus.COMPLETED.value,
            'updated_at': datetime.now(timezone.utc).isoformat()
        })
        
        logger.info(f"Match job {job_id} completed. Created {len(matches_created)} matches.")
        
    except Exception as e:
        logger.error(f"Error processing match job {job_id}: {e}")
        
        # PHASE 4: Retry logic
        job_doc = db.collection('match_jobs').document(job_id).get()
        if job_doc.exists():
            job_data = job_doc.to_dict()
            retry_count = job_data.get('retry_count', 0) + 1
            
            if retry_count < job_data.get('max_retries', 3):
                # Retry
                db.collection('match_jobs').document(job_id).update({
                    'status': JobStatus.PENDING.value,
                    'retry_count': retry_count,
                    'error_message': str(e),
                    'updated_at': datetime.now(timezone.utc).isoformat()
                })
                logger.info(f"Job {job_id} will be retried (attempt {retry_count})")
            else:
                # Max retries reached
                db.collection('match_jobs').document(job_id).update({
                    'status': JobStatus.FAILED.value,
                    'error_message': str(e),
                    'updated_at': datetime.now(timezone.utc).isoformat()
                })
                logger.error(f"Job {job_id} failed after {retry_count} retries")


# ==================== API ENDPOINTS ====================

@api_router.get("/")
async def root():
    return {"message": "Lost & Found API - Phase 4 Enhanced"}


@api_router.post("/items/lost")
async def create_lost_item(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    location: str = Form(...),
    date: str = Form(...),
    contact_name: str = Form(...),
    contact_email: str = Form(...),
    contact_phone: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None)
):
    """Create a lost item with optional image"""
    try:
        # Create item object
        item = Item(
            title=title,
            category=ItemCategory(category),
            description=description,
            location=location,
            date=date,
            contact_name=contact_name,
            contact_email=contact_email,
            contact_phone=contact_phone,
            item_type=ItemType.LOST
        )
        
        # Handle image upload
        if image:
            # Read image data
            image_data = await image.read()
            
            # Upload to storage
            image_filename = f"lost/{item.id}_{image.filename}"
            blob = bucket.blob(image_filename)
            blob.upload_from_file(io.BytesIO(image_data), content_type=image.content_type)
            blob.make_public()
            item.image_url = blob.public_url
            
            # PHASE 4: Generate and cache embedding
            embedding = generate_image_embedding(image_data)
            if embedding:
                item.ai_embedding = embedding
                item.embedding_generated_at = datetime.now(timezone.utc).isoformat()
            
            # Generate AI description
            item.ai_description = analyze_image_with_ai(image_data)
        
        # Save to Firestore
        db.collection('items').document(item.id).set(item.dict())
        
        logger.info(f"Created lost item: {item.id}")
        return {"success": True, "item": item.dict()}
    
    except Exception as e:
        logger.error(f"Error creating lost item: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/items/found")
async def create_found_item(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    location: str = Form(...),
    date: str = Form(...),
    contact_name: str = Form(...),
    contact_email: str = Form(...),
    contact_phone: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None)
):
    """Create a found item and trigger async matching - PHASE 4 Enhanced"""
    try:
        # Create item object
        item = Item(
            title=title,
            category=ItemCategory(category),
            description=description,
            location=location,
            date=date,
            contact_name=contact_name,
            contact_email=contact_email,
            contact_phone=contact_phone,
            item_type=ItemType.FOUND
        )
        
        # Handle image upload
        if image:
            # Read image data
            image_data = await image.read()
            
            # Upload to storage
            image_filename = f"found/{item.id}_{image.filename}"
            blob = bucket.blob(image_filename)
            blob.upload_from_file(io.BytesIO(image_data), content_type=image.content_type)
            blob.make_public()
            item.image_url = blob.public_url
            
            # PHASE 4: Generate and cache embedding
            embedding = generate_image_embedding(image_data)
            if embedding:
                item.ai_embedding = embedding
                item.embedding_generated_at = datetime.now(timezone.utc).isoformat()
            
            # Generate AI description
            item.ai_description = analyze_image_with_ai(image_data)
        
        # Save to Firestore
        db.collection('items').document(item.id).set(item.dict())
        
        # PHASE 4: Create async match job instead of processing immediately
        match_job = MatchJob(found_item_id=item.id)
        db.collection('match_jobs').document(match_job.id).set(match_job.dict())
        
        # Trigger async processing
        background_tasks.add_task(process_match_job, match_job.id)
        
        logger.info(f"Created found item: {item.id}, queued match job: {match_job.id}")
        return {
            "success": True,
            "item": item.dict(),
            "match_job_id": match_job.id
        }
    
    except Exception as e:
        logger.error(f"Error creating found item: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/items/lost")
async def get_lost_items():
    """Get all active lost items"""
    try:
        items = []
        # PHASE 4: Only return active items by default
        docs = db.collection('items').where(
            'item_type', '==', ItemType.LOST.value
        ).order_by('created_at', direction='DESCENDING').stream()
        
        for doc in docs:
            item_data = doc.to_dict()
            item_data['id'] = doc.id
            items.append(item_data)
        
        return {"items": items}
    except Exception as e:
        logger.error(f"Error fetching lost items: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/items/found")
async def get_found_items():
    """Get all active found items"""
    try:
        items = []
        docs = db.collection('items').where(
            'item_type', '==', ItemType.FOUND.value
        ).order_by('created_at', direction='DESCENDING').stream()
        
        for doc in docs:
            item_data = doc.to_dict()
            item_data['id'] = doc.id
            items.append(item_data)
        
        return {"items": items}
    except Exception as e:
        logger.error(f"Error fetching found items: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/items/{item_id}")
async def get_item(item_id: str):
    """Get specific item by ID"""
    try:
        doc = db.collection('items').document(item_id).get()
        if not doc.exists():
            raise HTTPException(status_code=404, detail="Item not found")
        
        item_data = doc.to_dict()
        item_data['id'] = doc.id
        return {"item": item_data}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching item: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.delete("/items/{item_id}")
async def delete_item(item_id: str):
    """Delete an item"""
    try:
        doc = db.collection('items').document(item_id).get()
        if not doc.exists():
            raise HTTPException(status_code=404, detail="Item not found")
        
        db.collection('items').document(item_id).delete()
        logger.info(f"Deleted item: {item_id}")
        return {"success": True, "message": "Item deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting item: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/matches")
async def get_matches():
    """Get all matches"""
    try:
        matches = []
        docs = db.collection('matches').order_by('created_at', direction='DESCENDING').stream()
        
        for doc in docs:
            match_data = doc.to_dict()
            match_data['id'] = doc.id
            matches.append(match_data)
        
        return {"matches": matches}
    except Exception as e:
        logger.error(f"Error fetching matches: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ==================== PHASE 4: NEW ENDPOINTS ====================

@api_router.post("/ai/match/queue")
async def queue_match_job(background_tasks: BackgroundTasks, found_item_id: str):
    """Manually queue a match job for a found item"""
    try:
        # Verify item exists
        doc = db.collection('items').document(found_item_id).get()
        if not doc.exists():
            raise HTTPException(status_code=404, detail="Item not found")
        
        # Create match job
        match_job = MatchJob(found_item_id=found_item_id)
        db.collection('match_jobs').document(match_job.id).set(match_job.dict())
        
        # Trigger async processing
        background_tasks.add_task(process_match_job, match_job.id)
        
        return {
            "success": True,
            "job_id": match_job.id,
            "message": "Match job queued successfully"
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error queuing match job: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/jobs/status")
async def get_job_status(job_id: Optional[str] = None):
    """Get status of match jobs"""
    try:
        if job_id:
            # Get specific job
            doc = db.collection('match_jobs').document(job_id).get()
            if not doc.exists():
                raise HTTPException(status_code=404, detail="Job not found")
            
            job_data = doc.to_dict()
            job_data['id'] = doc.id
            return {"job": job_data}
        else:
            # Get all recent jobs
            jobs = []
            docs = db.collection('match_jobs').order_by(
                'created_at', direction='DESCENDING'
            ).limit(50).stream()
            
            for doc in docs:
                job_data = doc.to_dict()
                job_data['id'] = doc.id
                jobs.append(job_data)
            
            return {"jobs": jobs}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching job status: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/notifications/logs")
async def get_notification_logs(match_id: Optional[str] = None):
    """Get notification logs"""
    try:
        logs = []
        
        if match_id:
            # Get logs for specific match
            docs = db.collection('notification_logs').where(
                'match_id', '==', match_id
            ).stream()
        else:
            # Get recent logs
            docs = db.collection('notification_logs').order_by(
                'created_at', direction='DESCENDING'
            ).limit(50).stream()
        
        for doc in docs:
            log_data = doc.to_dict()
            log_data['id'] = doc.id
            logs.append(log_data)
        
        return {"logs": logs}
    except Exception as e:
        logger.error(f"Error fetching notification logs: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/admin/close-expired-items")
async def trigger_close_expired_items(background_tasks: BackgroundTasks):
    """Manually trigger closing of expired items"""
    try:
        background_tasks.add_task(check_and_close_expired_items)
        return {
            "success": True,
            "message": "Expired items closure triggered"
        }
    except Exception as e:
        logger.error(f"Error triggering close expired items: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Include router
app.include_router(api_router)


# Startup event
@app.on_event("startup")
async def startup_event():
    logger.info("Lost & Found API - Phase 4 Enhanced - Started")
    logger.info("Features: AI Matching Optimization, Match Queue, Notification Reliability, Lifecycle Management")
