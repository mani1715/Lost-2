import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Upload, X } from 'lucide-react';

const categories = ['Electronics', 'Accessories', 'Documents', 'Clothing', 'Pets', 'Other'];

export function ItemForm({ type, onClose, onSubmit }) {
  const [formData, setFormData] = useState({
    title: '',
    category: '',
    description: '',
    location: '',
    date: new Date().toISOString().split('T')[0],
    contact_name: '',
    contact_email: '',
    contact_phone: ''
  });
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const submitData = new FormData();
    Object.keys(formData).forEach(key => {
      submitData.append(key, formData[key]);
    });
    if (image) {
      submitData.append('image', image);
    }

    await onSubmit(submitData);
    setSubmitting(false);
  };

  const isValid = formData.title && formData.category && formData.description && 
                  formData.location && formData.date && formData.contact_name && 
                  formData.contact_email;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="item-form-dialog">
        <DialogHeader>
          <DialogTitle className="text-2xl">
            Report {type === 'lost' ? 'Lost' : 'Found'} Item
          </DialogTitle>
          <DialogDescription>
            Fill in the details below. AI will analyze the image to help with matching.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Image Upload */}
          <div className="space-y-2">
            <Label>Item Photo (Optional but recommended for AI matching)</Label>
            {!imagePreview ? (
              <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                <Upload className="h-8 w-8 text-slate-400 mb-2" />
                <span className="text-sm text-slate-500">Click to upload image</span>
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={handleImageChange}
                  data-testid="image-upload-input"
                />
              </label>
            ) : (
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-48 object-cover rounded-lg"
                  data-testid="image-preview"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                  data-testid="remove-image-button"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Item Title *</Label>
            <Input
              id="title"
              placeholder="e.g., Black iPhone 14 Pro"
              value={formData.title}
              onChange={(e) => handleChange('title', e.target.value)}
              data-testid="title-input"
              required
            />
          </div>

          {/* Category */}
          <div className="space-y-2">
            <Label htmlFor="category">Category *</Label>
            <Select value={formData.category} onValueChange={(value) => handleChange('category', value)}>
              <SelectTrigger data-testid="category-select">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map(cat => (
                  <SelectItem key={cat} value={cat} data-testid={`category-option-${cat}`}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              placeholder="Provide detailed description (color, size, distinctive features, etc.)"
              value={formData.description}
              onChange={(e) => handleChange('description', e.target.value)}
              rows={4}
              data-testid="description-input"
              required
            />
          </div>

          {/* Location & Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="location">Location *</Label>
              <Input
                id="location"
                placeholder="e.g., Central Park, NYC"
                value={formData.location}
                onChange={(e) => handleChange('location', e.target.value)}
                data-testid="location-input"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Date {type === 'lost' ? 'Lost' : 'Found'} *</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => handleChange('date', e.target.value)}
                data-testid="date-input"
                required
              />
            </div>
          </div>

          {/* Contact Information */}
          <div className="space-y-4 p-4 bg-indigo-50 rounded-lg border border-indigo-100">
            <h3 className="font-semibold text-indigo-900">Contact Information</h3>
            <div className="space-y-2">
              <Label htmlFor="contact_name">Your Name *</Label>
              <Input
                id="contact_name"
                placeholder="Full name"
                value={formData.contact_name}
                onChange={(e) => handleChange('contact_name', e.target.value)}
                data-testid="contact-name-input"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_email">Email *</Label>
              <Input
                id="contact_email"
                type="email"
                placeholder="your@email.com"
                value={formData.contact_email}
                onChange={(e) => handleChange('contact_email', e.target.value)}
                data-testid="contact-email-input"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_phone">Phone (Optional)</Label>
              <Input
                id="contact_phone"
                type="tel"
                placeholder="+1 234 567 8900"
                value={formData.contact_phone}
                onChange={(e) => handleChange('contact_phone', e.target.value)}
                data-testid="contact-phone-input"
              />
            </div>
          </div>

          {/* Submit Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
              data-testid="cancel-button"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!isValid || submitting}
              className="bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800"
              data-testid="submit-button"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                `Submit ${type === 'lost' ? 'Lost' : 'Found'} Item`
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}