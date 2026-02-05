import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, AlertCircle, TrendingUp, Calendar } from 'lucide-react';

export function MatchHistory({ matches, items, onClose }) {
  const getItemById = (id) => items.find(item => item.id === id);

  const getConfidenceBadge = (score) => {
    if (score >= 95) {
      return <Badge className="bg-teal-500">Excellent: {score.toFixed(1)}%</Badge>;
    } else if (score >= 85) {
      return <Badge className="bg-green-500">High: {score.toFixed(1)}%</Badge>;
    } else {
      return <Badge variant="secondary">Medium: {score.toFixed(1)}%</Badge>;
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="match-history-modal">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <CheckCircle className="h-6 w-6 text-teal-600" />
            Match History
          </DialogTitle>
          <DialogDescription>
            AI-powered matches between lost and found items
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {matches.length === 0 ? (
            <Card className="p-12 text-center">
              <AlertCircle className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 text-lg">No matches found yet</p>
              <p className="text-slate-400 text-sm mt-2">
                Matches will appear here when found items are matched with lost items
              </p>
            </Card>
          ) : (
            matches.map(match => {
              const lostItem = getItemById(match.lost_item_id);
              const foundItem = getItemById(match.found_item_id);

              return (
                <Card key={match.id} className="border-2 border-teal-100" data-testid={`match-card-${match.id}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-teal-600" />
                        <span className="font-semibold text-lg">Match Found</span>
                      </div>
                      {getConfidenceBadge(match.confidence_score)}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Lost Item */}
                      <div className="bg-indigo-50 p-4 rounded-lg">
                        <h4 className="font-semibold text-indigo-900 mb-2">📋 Lost Item</h4>
                        {lostItem ? (
                          <>
                            <p className="font-medium" data-testid="match-lost-title">{lostItem.title}</p>
                            <p className="text-sm text-slate-600 mt-1">{lostItem.category}</p>
                            <p className="text-sm text-slate-600">📍 {lostItem.location}</p>
                            <p className="text-sm text-slate-600">
                              📧 {lostItem.contact_email}
                            </p>
                          </>
                        ) : (
                          <p className="text-sm text-slate-500">Item not found</p>
                        )}
                      </div>

                      {/* Found Item */}
                      <div className="bg-teal-50 p-4 rounded-lg">
                        <h4 className="font-semibold text-teal-900 mb-2">✓ Found Item</h4>
                        {foundItem ? (
                          <>
                            <p className="font-medium" data-testid="match-found-title">{foundItem.title}</p>
                            <p className="text-sm text-slate-600 mt-1">{foundItem.category}</p>
                            <p className="text-sm text-slate-600">📍 {foundItem.location}</p>
                            <p className="text-sm text-slate-600">
                              📧 {foundItem.contact_email}
                            </p>
                          </>
                        ) : (
                          <p className="text-sm text-slate-500">Item not found</p>
                        )}
                      </div>
                    </div>

                    {/* Match Details */}
                    {match.match_details && (
                      <div className="mt-4 p-3 bg-slate-50 rounded text-sm">
                        <p className="font-medium mb-2">Match Details:</p>
                        <div className="grid grid-cols-2 gap-2 text-slate-600">
                          {match.match_details.category_match !== undefined && (
                            <p>Category: {match.match_details.category_match ? '✓' : '✗'}</p>
                          )}
                          {match.match_details.text_similarity !== undefined && (
                            <p>Text Similarity: {(match.match_details.text_similarity * 100).toFixed(1)}%</p>
                          )}
                          {match.match_details.location_similarity !== undefined && (
                            <p>Location: {(match.match_details.location_similarity * 100).toFixed(1)}%</p>
                          )}
                          {match.match_details.embedding_similarity !== undefined && match.match_details.embedding_similarity !== 'not_available' && (
                            <p>AI Visual: {(match.match_details.embedding_similarity * 100).toFixed(1)}%</p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                      <Calendar className="h-3 w-3" />
                      <span>Created: {new Date(match.created_at).toLocaleString()}</span>
                      {match.processed_at && (
                        <span className="ml-2">• Processed: {new Date(match.processed_at).toLocaleString()}</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}