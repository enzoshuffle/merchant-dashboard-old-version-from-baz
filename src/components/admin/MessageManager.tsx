
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { MetricMessage } from '@/types/admin';
import { toast } from '@/hooks/use-toast';
import { Edit, Trash2 } from 'lucide-react';

export const MessageManager = () => {
  const [messages, setMessages] = useState<MetricMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingMessage, setEditingMessage] = useState<MetricMessage | null>(null);
  const [newMessage, setNewMessage] = useState({
    metric_type: '',
    trend_condition: '',
    message: '',
  });

  useEffect(() => {
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('metric_messages')
        .select('*')
        .order('metric_type', { ascending: true });

      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveMessage = async () => {
    try {
      if (editingMessage) {
        const { error } = await supabase
          .from('metric_messages')
          .update({
            message: newMessage.message,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingMessage.id);

        if (error) throw error;
        toast({
          title: "Success",
          description: "Message updated successfully",
        });
      } else {
        const { error } = await supabase
          .from('metric_messages')
          .insert({
            metric_type: newMessage.metric_type,
            trend_condition: newMessage.trend_condition,
            message: newMessage.message,
          });

        if (error) throw error;
        toast({
          title: "Success",
          description: "Message created successfully",
        });
      }

      setNewMessage({ metric_type: '', trend_condition: '', message: '' });
      setEditingMessage(null);
      fetchMessages();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save message",
        variant: "destructive",
      });
    }
  };

  const handleEditMessage = (message: MetricMessage) => {
    setEditingMessage(message);
    setNewMessage({
      metric_type: message.metric_type,
      trend_condition: message.trend_condition,
      message: message.message,
    });
  };

  const handleDeleteMessage = async (id: string) => {
    try {
      const { error } = await supabase
        .from('metric_messages')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast({
        title: "Success",
        description: "Message deleted successfully",
      });
      fetchMessages();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete message",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading messages...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingMessage ? 'Edit Message' : 'Create New Message'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="metric_type">Metric Type</Label>
              <Select
                value={newMessage.metric_type}
                onValueChange={(value) =>
                  setNewMessage({ ...newMessage, metric_type: value })
                }
                disabled={!!editingMessage}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select metric type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly_spend">Weekly Spend</SelectItem>
                  <SelectItem value="weekly_visits">Weekly Visits</SelectItem>
                  <SelectItem value="profiles">Profiles</SelectItem>
                  <SelectItem value="roi">ROI</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="trend_condition">Trend Condition</Label>
              <Select
                value={newMessage.trend_condition}
                onValueChange={(value) =>
                  setNewMessage({ ...newMessage, trend_condition: value })
                }
                disabled={!!editingMessage}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select trend condition" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="positive">Positive</SelectItem>
                  <SelectItem value="negative">Negative</SelectItem>
                  <SelectItem value="neutral">Neutral</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="message">Message</Label>
            <Input
              id="message"
              value={newMessage.message}
              onChange={(e) =>
                setNewMessage({ ...newMessage, message: e.target.value })
              }
              placeholder="Enter the message to display"
            />
          </div>
          <div className="flex space-x-2">
            <Button onClick={handleSaveMessage}>
              {editingMessage ? 'Update Message' : 'Create Message'}
            </Button>
            {editingMessage && (
              <Button
                variant="outline"
                onClick={() => {
                  setEditingMessage(null);
                  setNewMessage({ metric_type: '', trend_condition: '', message: '' });
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Existing Messages</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Metric Type</TableHead>
                <TableHead>Trend Condition</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {messages.map((message) => (
                <TableRow key={message.id}>
                  <TableCell className="capitalize">
                    {message.metric_type.replace('_', ' ')}
                  </TableCell>
                  <TableCell className="capitalize">
                    {message.trend_condition}
                  </TableCell>
                  <TableCell>{message.message}</TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditMessage(message)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteMessage(message.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {messages.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No messages configured yet.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
