import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, ShieldCheck, Trash2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { NotificationItem } from '../types/citypulse';

export const ProfileNotificationsPage: React.FC = () => {
  const { user, latestNotification, refreshNotificationsCount } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const load = async () => {
    const list = await apiClient.listNotifications();
    setNotifications(list);
    await refreshNotificationsCount();
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!latestNotification) return;
    setNotifications((prev) =>
      prev.some((n) => n.id === latestNotification.id) ? prev : [latestNotification, ...prev]
    );
  }, [latestNotification]);

  const handleMarkRead = async (id: number) => {
    await apiClient.markNotificationRead(id);
    load();
  };

  const handleMarkAllRead = async () => {
    await apiClient.markAllNotificationsRead();
    load();
  };

  const handleDeleteNotification = async (id: number) => {
    await apiClient.deleteNotification(id);
    load();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 card-surface p-6 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
          <User className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{user?.fullName || 'Guest User'}</h1>
          <div className="text-xs font-mono text-slate-500 mt-0.5">{user?.emailMasked || 'Not signed in'}</div>
        </div>
        <div className="space-y-2 text-xs pt-2 border-t border-slate-100">
          <div className="flex justify-between">
            <span className="text-slate-500">Role</span>
            <span className="font-bold text-slate-900">{user?.role || 'GUEST'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Assigned Zone</span>
            <span className="font-semibold text-slate-800">{user?.zoneName || 'Gurugram'}</span>
          </div>
          {user?.departmentName && (
            <div className="flex justify-between">
              <span className="text-slate-500">Department</span>
              <span className="font-semibold text-slate-800 text-right">{user.departmentName}</span>
            </div>
          )}
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
          <span>Your email and phone number are masked in API responses and never shown on public issue feeds.</span>
        </div>
      </div>

      <div className="lg:col-span-8 card-surface p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-5 h-5 text-teal-600" />
            Notifications Feed
          </h2>
          <div className="flex items-center gap-2.5">
            <span className="text-xs text-slate-500">{notifications.filter((n) => !n.isRead).length} unread</span>
            {notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
              >
                Mark All Read
              </button>
            )}
          </div>
        </div>

        {notifications.length === 0 ? (
          <div className="text-sm text-slate-500 py-8 text-center">No notifications yet.</div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border transition-colors ${
                  n.isRead ? 'bg-white border-slate-200' : 'bg-teal-50/40 border-teal-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{n.title}</div>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400">
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                      {n.issueId && (
                        <Link to={`/issues/${n.issueId}`} className="font-semibold text-teal-700 hover:underline">
                          Open Issue →
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        Mark Read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteNotification(n.id)}
                      className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200"
                      title="Delete notification"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
