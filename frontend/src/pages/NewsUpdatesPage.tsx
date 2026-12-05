import React, { useEffect, useState } from 'react';
import { Calendar, ExternalLink, MapPin, Newspaper, RefreshCw } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { NEWS_CATEGORY_LABELS, NewsCategory, NewsFeedResponse } from '../types/citypulse';

const NEWS_TABS: NewsCategory[] = [
  'ALL',
  'ROAD_ACCIDENTS',
  'ROAD_INFRASTRUCTURE',
  'ROAD_CONSTRUCTION',
  'ROAD_REPAIRS',
  'TRAFFIC_ALERTS',
  'ROAD_SAFETY',
];

export const NewsUpdatesPage: React.FC = () => {
  const { selectedCity } = useAuth();
  const [category, setCategory] = useState<NewsCategory>('ALL');
  const [feed, setFeed] = useState<NewsFeedResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (cat: NewsCategory) => {
    setLoading(true);
    try {
      const res = await apiClient.getNews({ category: cat, city: selectedCity, max: 9 });
      setFeed(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(category);
  }, [category, selectedCity]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-blue-600" />
            {selectedCity} Road News & Updates
          </h1>
          <p className="text-sm text-slate-600">
            Live road infrastructure, construction, repair, traffic alert, and safety updates powered by GNews.
          </p>
        </div>
        <button
          type="button"
          onClick={() => load(category)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {NEWS_TABS.map((tab) => {
          const active = category === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setCategory(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {NEWS_CATEGORY_LABELS[tab]}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          Loading {NEWS_CATEGORY_LABELS[category]} from GNews...
        </div>
      ) : feed?.errorMessage && feed.articles.length === 0 ? (
        <div className="card-surface p-6 border-red-200 bg-red-50/40 text-sm text-red-700">
          {feed.errorMessage}
        </div>
      ) : !feed || feed.articles.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No articles available for {NEWS_CATEGORY_LABELS[category]} in {selectedCity} right now.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {feed.articles.map((article) => (
            <article key={article.id} className="card-surface overflow-hidden flex flex-col justify-between">
              {article.image ? (
                <img src={article.image} alt={article.title} className="w-full h-44 object-cover bg-slate-100" />
              ) : (
                <div className="w-full h-32 bg-slate-100 flex items-center justify-center text-slate-400 text-xs">
                  No Thumbnail Available
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      {NEWS_CATEGORY_LABELS[article.category] || article.category}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 truncate max-w-[130px]">{article.sourceName}</span>
                  </div>
                  <h2 className="text-sm font-bold text-slate-900 leading-snug">{article.title}</h2>
                  <p className="text-xs text-slate-600 line-clamp-3">{article.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-blue-600 shrink-0" />
                      {article.locationHint}
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      <Calendar className="w-3 h-3" />
                      {new Date(article.publishedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-xs font-semibold text-blue-700 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    Read More <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
