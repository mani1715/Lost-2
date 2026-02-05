import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Calendar, Mail, Phone, User, Tag, Trash2, X } from 'lucide-react';

const categoryColors = {
  Electronics: 'bg-purple-100 text-purple-800 border-purple-200',
  Accessories: 'bg-pink-100 text-pink-800 border-pink-200',
  Documents: 'bg-blue-100 text-blue-800 border-blue-200',
  Clothing: 'bg-green-100 text-green-800 border-green-200',
  Pets: 'bg-orange-100 text-orange-800 border-orange-200',
  Other: 'bg-slate-100 text-slate-800 border-slate-200'
};

export function ItemDetailModal({ item, onClose, onDelete }) {
  const getStatusBadge = () => {
    if (item.lifecycle_status === 'closed') {
      return <Badge variant="secondary" data-testid="modal-status-closed">Closed</Badge>;
    }
    if (item.lifecycle_status === 'matched') {
      return <Badge variant="success" data-testid="modal-status-matched">Matched</Badge>;
    }
    return <Badge variant="default" data-testid="modal-status-active">Active</Badge>;
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="item-detail-modal">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <DialogTitle className="text-2xl mb-2" data-testid="modal-item-title">{item.title}</DialogTitle>
              <div className="flex items-center gap-2">
                <Badge className={`${categoryColors[item.category]} border`} data-testid="modal-item-category">
                  <Tag className="h-3 w-3 mr-1" />
                  {item.category}
                </Badge>
                {getStatusBadge()}
                <Badge variant="outline" data-testid="modal-item-type">
                  {item.item_type === 'lost' ? '📋 Lost' : '✓ Found'}
                </Badge>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Image */}
          {item.image_url && (
            <div className="rounded-lg overflow-hidden">
              <img
                src={item.image_url}
                alt={item.title}
                className="w-full h-96 object-cover"
                data-testid="modal-item-image"
              />
            </div>
          )}

          {/* Description */}
          <div>
            <h3 className="font-semibold text-lg mb-2">Description</h3>
            <p className="text-slate-600" data-testid="modal-item-description">{item.description}</p>
          </div>

          {/* AI Analysis */}
          {item.ai_description && (
            <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100">
              <h3 className="font-semibold text-lg mb-2 text-indigo-900 flex items-center gap-2">
                🤖 AI Analysis
              </h3>
              <p className="text-slate-700" data-testid="modal-ai-description">{item.ai_description}</p>
              {item.embedding_generated_at && (
                <p className="text-xs text-slate-500 mt-2">
                  Embedding cached: {new Date(item.embedding_generated_at).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {/* Location & Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-600">
                <MapPin className="h-5 w-5" />
                <span className="font-medium">Location</span>
              </div>
              <p className="text-slate-800 pl-7" data-testid="modal-item-location">{item.location}</p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-600">
                <Calendar className="h-5 w-5" />
                <span className="font-medium">Date</span>
              </div>
              <p className="text-slate-800 pl-7" data-testid="modal-item-date">
                {new Date(item.date).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </p>
            </div>
          </div>

          {/* Contact Information */}
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
            <h3 className="font-semibold text-lg mb-3">Contact Information</h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-slate-500" />
                <span className="text-slate-700" data-testid="modal-contact-name">{item.contact_name}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-500" />
                <a
                  href={`mailto:${item.contact_email}`}
                  className="text-indigo-600 hover:underline"
                  data-testid="modal-contact-email"
                >
                  {item.contact_email}
                </a>
              </div>
              {item.contact_phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-slate-500" />
                  <a
                    href={`tel:${item.contact_phone}`}
                    className="text-indigo-600 hover:underline"
                    data-testid="modal-contact-phone"
                  >
                    {item.contact_phone}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Metadata */}
          <div className="text-xs text-slate-500 space-y-1 border-t pt-4">
            <p>Created: {new Date(item.created_at).toLocaleString()}</p>
            <p>Updated: {new Date(item.updated_at).toLocaleString()}</p>
            {item.closed_at && (
              <p className="text-red-600">Closed: {new Date(item.closed_at).toLocaleString()}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={onClose}
              data-testid="modal-close-button"
            >
              <X className="h-4 w-4 mr-2" />
              Close
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (window.confirm('Are you sure you want to delete this item?')) {
                  onDelete(item.id);
                }
              }}
              data-testid="modal-delete-button"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Item
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}