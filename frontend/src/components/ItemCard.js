import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, Calendar, Tag } from 'lucide-react';

const categoryColors = {
  Electronics: 'bg-purple-100 text-purple-800 border-purple-200',
  Accessories: 'bg-pink-100 text-pink-800 border-pink-200',
  Documents: 'bg-blue-100 text-blue-800 border-blue-200',
  Clothing: 'bg-green-100 text-green-800 border-green-200',
  Pets: 'bg-orange-100 text-orange-800 border-orange-200',
  Other: 'bg-slate-100 text-slate-800 border-slate-200'
};

export function ItemCard({ item, onClick, statusBadge }) {
  return (
    <Card
      className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:-translate-y-1 border-2 hover:border-indigo-200 bg-white"
      onClick={onClick}
      data-testid={`item-card-${item.id}`}
    >
      {item.image_url && (
        <div className="h-48 overflow-hidden rounded-t-lg">
          <img
            src={item.image_url}
            alt={item.title}
            className="w-full h-full object-cover"
            data-testid="item-image"
          />
        </div>
      )}
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg mb-2 line-clamp-1" data-testid="item-title">
              {item.title}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge
                className={`${categoryColors[item.category]} border`}
                data-testid="item-category"
              >
                <Tag className="h-3 w-3 mr-1" />
                {item.category}
              </Badge>
              {statusBadge}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <CardDescription className="line-clamp-2 mb-3" data-testid="item-description">
          {item.description}
        </CardDescription>
        <div className="space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span className="line-clamp-1" data-testid="item-location">{item.location}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span data-testid="item-date">{new Date(item.date).toLocaleDateString()}</span>
          </div>
        </div>
        {item.ai_description && (
          <div className="mt-3 pt-3 border-t border-slate-100">
            <p className="text-xs text-indigo-600 font-medium mb-1">🤖 AI Analysis</p>
            <p className="text-xs text-slate-500 line-clamp-2" data-testid="ai-description">
              {item.ai_description}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}