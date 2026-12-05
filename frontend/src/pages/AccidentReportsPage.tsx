import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Calendar, ExternalLink, MapPin, RefreshCw } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { CivicIssue, NewsFeedResponse } from '../types/citypulse';
import { PriorityBadge, StatusBadge } from '../components/Badges';

export const AccidentReportsPage: React.FC = () => {
  const { selectedCity } = useAuth();
  const [newsFeed, setNewsFeed] = useState<NewsFeedResponse | null>(null);
  const [loadingNews, setLoadingNews] = useState(true);
  const [reportedAccidents, setReportedAccidents] = useState<CivicIssue[]>([]);
  const [loadingIssues, setLoadingIssues] = useState(true);

  const loadData = async () => {
    setLoadingNews(true);
    setLoadingIssues(true);
    try {
      const [news, issues] = await Promise.all([
        apiClient.getNews({ category: 'ROAD_ACCIDENTS', city: selectedCity, max: 9 }),
        apiClient.listIssues({ category: 'ROAD_ACCIDENT' }),
      ]);
      setNewsFeed(news);
      setReportedAccidents(issues);
    } finally {
      setLoadingNews(false);
      setLoadingIssues(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedCity]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-red-600" />
            {selectedCity} Accident Monitoring
          </h1>
          <p className="text-sm text-slate-600">
            Live road accident headlines from GNews paired with citizen-reported accident blackspots.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh Feed
        </button>
      </div>

      {/* Live GNews Accident Articles */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Live GNews Accident Headlines ({selectedCity})</h2>
          {newsFeed && (
            <span className="text-xs text-slate-500">
              {newsFeed.totalArticles} live article(s) · Updated {new Date(newsFeed.fetchedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        {loadingNews ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">Fetching live accident reports from GNews...</div>
        ) : newsFeed?.errorMessage && newsFeed.articles.length === 0 ? (
          <div className="card-surface p-6 border-red-200 bg-red-50/40 text-sm text-red-700">
            {newsFeed.errorMessage}
          </div>
        ) : !newsFeed || newsFeed.articles.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">
            No live accident articles returned by GNews for {selectedCity} right now.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {newsFeed.articles.map((article) => (
              <div key={article.id} className="card-surface overflow-hidden flex flex-col justify-between">
                {article.image && (
                  <img src={article.image} alt={article.title} className="w-full h-40 object-cover bg-slate-100" />
                )}
                <div className="p-5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                        {article.accidentCategory || 'Road Incident'}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">{article.sourceName}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{article.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-3">{article.description}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-500">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        {article.locationHint}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(article.publishedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center justify-center gap-1.5"
                    >
                      Read Full Article <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Citizen-Reported Accident Hazards */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Citizen-Reported Accident & Blackspot Alerts</h2>
          <Link to="/report" className="text-xs font-semibold text-blue-600 hover:underline">
            + Report Accident Hazard
          </Link>
        </div>

        {loadingIssues ? (
          <div className="card-surface p-6 text-sm text-slate-500">Loading citizen accident reports...</div>
        ) : reportedAccidents.length === 0 ? (
          <div className="card-surface p-6 text-sm text-slate-500">No citizen-reported accident hazards logged yet.</div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {reportedAccidents.map((issue) => (
              <Link
                key={issue.id}
                to={`/issues/${issue.id}`}
                className="card-surface p-5 space-y-2.5 hover:border-red-300 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-red-700">{issue.trackingCode}</span>
                  <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
                </div>
                <div className="text-sm font-bold text-slate-900">{issue.title}</div>
                <p className="text-xs text-slate-600 line-clamp-2">{issue.description}</p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span className="truncate max-w-[240px]">{issue.addressText || issue.zoneName}</span>
                  <StatusBadge status={issue.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
