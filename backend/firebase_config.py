import os
import uuid
from datetime import datetime
from typing import Optional, Dict, Any, List
import io


class MockFirestore:
    """Mock Firestore for development without Firebase credentials"""
    
    def __init__(self):
        self._collections = {}
    
    def collection(self, name: str):
        if name not in self._collections:
            self._collections[name] = MockCollection(name)
        return self._collections[name]


class MockCollection:
    def __init__(self, name: str):
        self.name = name
        self._documents = {}
    
    def document(self, doc_id: str = None):
        if doc_id is None:
            doc_id = str(uuid.uuid4())
        if doc_id not in self._documents:
            self._documents[doc_id] = MockDocument(doc_id, self)
        return self._documents[doc_id]
    
    def stream(self):
        return [MockDocumentSnapshot(doc_id, doc._data, self) 
                for doc_id, doc in self._documents.items() if doc._data]
    
    def where(self, field: str, op: str, value: Any):
        return MockQuery(self, [(field, op, value)])
    
    def order_by(self, field: str, direction: str = 'ASCENDING'):
        return MockQuery(self, [], order_field=field, order_direction=direction)
    
    def limit(self, count: int):
        return MockQuery(self, [], limit_count=count)


class MockQuery:
    def __init__(self, collection: MockCollection, filters: List = None, 
                 order_field: str = None, order_direction: str = 'ASCENDING',
                 limit_count: int = None):
        self.collection = collection
        self.filters = filters or []
        self.order_field = order_field
        self.order_direction = order_direction
        self.limit_count = limit_count
    
    def where(self, field: str, op: str, value: Any):
        new_filters = self.filters + [(field, op, value)]
        return MockQuery(self.collection, new_filters, self.order_field, 
                        self.order_direction, self.limit_count)
    
    def order_by(self, field: str, direction: str = 'ASCENDING'):
        return MockQuery(self.collection, self.filters, field, direction, self.limit_count)
    
    def limit(self, count: int):
        return MockQuery(self.collection, self.filters, self.order_field,
                        self.order_direction, count)
    
    def stream(self):
        results = []
        for doc_id, doc in self.collection._documents.items():
            if not doc._data:
                continue
            
            # Apply filters
            match = True
            for field, op, value in self.filters:
                doc_value = doc._data.get(field)
                if op == '==':
                    if doc_value != value:
                        match = False
                        break
                elif op == '!=':
                    if doc_value == value:
                        match = False
                        break
                elif op == '>':
                    if not (doc_value and doc_value > value):
                        match = False
                        break
                elif op == '>=':
                    if not (doc_value and doc_value >= value):
                        match = False
                        break
                elif op == '<':
                    if not (doc_value and doc_value < value):
                        match = False
                        break
                elif op == '<=':
                    if not (doc_value and doc_value <= value):
                        match = False
                        break
            
            if match:
                results.append(MockDocumentSnapshot(doc_id, doc._data, self.collection))
        
        # Apply ordering
        if self.order_field:
            reverse = self.order_direction == 'DESCENDING'
            results.sort(key=lambda x: x.to_dict().get(self.order_field, ''), reverse=reverse)
        
        # Apply limit
        if self.limit_count:
            results = results[:self.limit_count]
        
        return results


class MockDocument:
    def __init__(self, doc_id: str, collection: MockCollection):
        self.id = doc_id
        self.collection = collection
        self._data = None
    
    def set(self, data: Dict[str, Any], merge: bool = False):
        if merge and self._data:
            self._data.update(data)
        else:
            self._data = data.copy()
        return self
    
    def get(self):
        return MockDocumentSnapshot(self.id, self._data, self.collection)
    
    def update(self, data: Dict[str, Any]):
        if self._data:
            self._data.update(data)
        else:
            self._data = data.copy()
        return self
    
    def delete(self):
        self._data = None
        return self


class MockDocumentSnapshot:
    def __init__(self, doc_id: str, data: Optional[Dict], collection: MockCollection):
        self.id = doc_id
        self._data = data
        self.collection = collection
    
    def exists(self) -> bool:
        return self._data is not None
    
    def to_dict(self) -> Optional[Dict]:
        return self._data.copy() if self._data else None


class MockStorageBucket:
    """Mock Firebase Storage for development"""
    
    def __init__(self):
        self._blobs = {}
    
    def blob(self, path: str):
        if path not in self._blobs:
            self._blobs[path] = MockBlob(path)
        return self._blobs[path]


class MockBlob:
    def __init__(self, path: str):
        self.name = path
        self._data = None
        self.public_url = f"https://mock-storage.example.com/{path}"
    
    def upload_from_file(self, file_obj, content_type: str = None):
        self._data = file_obj.read()
        if hasattr(file_obj, 'seek'):
            file_obj.seek(0)
    
    def upload_from_string(self, data: str, content_type: str = None):
        self._data = data.encode() if isinstance(data, str) else data
    
    def make_public(self):
        pass
    
    def download_as_bytes(self) -> bytes:
        return self._data or b''


# Initialize mock Firebase
db = MockFirestore()
bucket = MockStorageBucket()


def initialize_firebase():
    """Initialize Firebase or return mock objects"""
    try:
        import firebase_admin
        from firebase_admin import credentials, firestore, storage
        
        # Try to initialize Firebase if credentials exist
        if not firebase_admin._apps:
            # Check for service account file
            service_account_path = os.environ.get('FIREBASE_SERVICE_ACCOUNT_PATH')
            if service_account_path and os.path.exists(service_account_path):
                cred = credentials.Certificate(service_account_path)
                firebase_admin.initialize_app(cred, {
                    'storageBucket': os.environ.get('FIREBASE_STORAGE_BUCKET')
                })
                return firestore.client(), storage.bucket()
    except Exception as e:
        print(f"Firebase initialization failed, using mock: {e}")
    
    # Return mock objects
    print("Using mock Firebase (in-memory storage)")
    return db, bucket


# Initialize and export
db, bucket = initialize_firebase()
