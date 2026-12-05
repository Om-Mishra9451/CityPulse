import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  ClipboardList,
  Droplets,
  ExternalLink,
  Eye,
  FileSearch,
  HardHat,
  Info,
  Landmark,
  Map as MapIcon,
  MessageSquareWarning,
  Search,
  ShieldAlert,
} from 'lucide-react';

export type PortalCategory = 'Road Mapping' | 'Complaints' | 'Monitoring' | 'Infrastructure';

export interface GovernmentPortal {
  id: string;
  name: string;
  department: string;
  category: PortalCategory;
  url: string;
  description: string;
  features: string[];
  icon: React.ComponentType<{ className?: string }>;
}

export const GOVERNMENT_PORTALS: GovernmentPortal[] = [
  {
    id: 'up-pwd-gis',
    name: 'UP PWD GIS Portal',
    department: 'Uttar Pradesh Public Works Department (OneMap UP)',
    category: 'Road Mapping',
    url: 'https://onemapup.nic.in/uppwd/',
    description:
      'Statewide geospatial road network portal providing official GIS layers, road classifications, and geographical corridor mapping across Uttar Pradesh.',
    features: [
      'Uttar Pradesh road network and GIS mapping.',
      'Road infrastructure information.',
      'Road categories and geographical road data.',
      'Useful for understanding existing government road mapping systems.',
    ],
    icon: MapIcon,
  },
  {
    id: 'up-pwd-nigrani',
    name: 'UP PWD Nigrani',
    department: 'UP PWD Road Inspection & Pothole Monitoring',
    category: 'Monitoring',
    url: 'https://onemapup.nic.in/uppwd/',
    description:
      'Government road inspection and pothole monitoring reference supporting geotagged road condition feedback and corridor oversight.',
    features: [
      'Pothole monitoring and road inspection initiative.',
      'Road condition feedback.',
      'Geotagged road problem reporting.',
      'Government road monitoring reference.',
    ],
    icon: Eye,
  },
  {
    id: 'up-jansunwai',
    name: 'UP Jansunwai Portal',
    department: 'UP Integrated Grievance Redressal System (IGRS)',
    category: 'Complaints',
    url: 'https://www.jansunwai.up.nic.in/',
    description:
      'Official public grievance portal of Uttar Pradesh where citizens can lodge road complaints, route issues to departments, and track resolution.',
    features: [
      'Register road-related public complaints.',
      'Track grievance status.',
      'Submit complaints to concerned government departments.',
      'Follow up on unresolved complaints.',
    ],
    icon: MessageSquareWarning,
  },
  {
    id: 'up-pwd-chanakya',
    name: 'UP PWD Works Monitoring / Chanakya',
    department: 'UP PWD Works Management System',
    category: 'Monitoring',
    url: 'https://wms.uppwd.gov.in/nigranilogin.aspx',
    description:
      'Departmental works management and project tracking platform covering road construction progress, departmental works, and contractor records.',
    features: [
      'Government road works monitoring.',
      'Infrastructure project tracking.',
      'Departmental works and contractor-related information.',
    ],
    icon: HardHat,
  },
  {
    id: 'jjm-up',
    name: 'Jal Jeevan Mission UP',
    department: 'UP State Water & Sanitation Mission (SWSM)',
    category: 'Infrastructure',
    url: 'https://www.jjm.up.gov.in/',
    description:
      'State rural water supply and pipeline infrastructure portal offering visibility into water projects and post-excavation road restoration monitoring.',
    features: [
      'Rural infrastructure and water supply projects.',
      'Road restoration-related monitoring.',
      'Information about infrastructure implementation.',
    ],
    icon: Droplets,
  },
];

const CATEGORIES: Array<'All' | PortalCategory> = [
  'All',
  'Road Mapping',
  'Complaints',
  'Monitoring',
  'Infrastructure',
];

const CATEGORY_BADGE_STYLES: Record<PortalCategory, string> = {
  'Road Mapping': 'bg-blue-50 text-blue-800 border-blue-200',
  Complaints: 'bg-amber-50 text-amber-800 border-amber-200',
  Monitoring: 'bg-navy-900/5 text-navy-900 border-slate-300',
  Infrastructure: 'bg-teal-50 text-teal-800 border-teal-200',
};

export const GovernmentPortalsPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | PortalCategory>('All');

  // Dynamic summary metrics computed strictly from GOVERNMENT_PORTALS
  const summaryMetrics = useMemo(() => {
    const totalPortals = GOVERNMENT_PORTALS.length;
    const complaintPortals = GOVERNMENT_PORTALS.filter((p) => p.category === 'Complaints').length;
    const mappingPortals = GOVERNMENT_PORTALS.filter((p) => p.category === 'Road Mapping').length;
    const monitoringAndInfraPortals = GOVERNMENT_PORTALS.filter(
      (p) => p.category === 'Monitoring' || p.category === 'Infrastructure'
    ).length;

    return {
      totalPortals,
      complaintPortals,
      mappingPortals,
      monitoringAndInfraPortals,
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<'All' | PortalCategory, number> = {
      All: GOVERNMENT_PORTALS.length,
      'Road Mapping': 0,
      Complaints: 0,
      Monitoring: 0,
      Infrastructure: 0,
    };
    for (const portal of GOVERNMENT_PORTALS) {
      counts[portal.category] += 1;
    }
    return counts;
  }, []);

  const filteredPortals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GOVERNMENT_PORTALS.filter((portal) => {
      if (selectedCategory !== 'All' && portal.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        portal.name.toLowerCase().includes(q) ||
        portal.department.toLowerCase().includes(q) ||
        portal.category.toLowerCase().includes(q) ||
        portal.description.toLowerCase().includes(q) ||
        portal.url.toLowerCase().includes(q) ||
        portal.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Official Navy Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-blue-900 text-white p-6 sm:p-7 shadow-md border border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold tracking-wide text-blue-100">
              <Landmark className="w-3.5 h-3.5 text-blue-300" />
              Uttar Pradesh Public Infrastructure Directory
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Government Road Portals
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Direct directory connecting Lucknow and Uttar Pradesh citizens with official state platforms for GIS road mapping, pothole inspection, grievance registration, and infrastructure works monitoring.
            </p>
          </div>

          <Link
            to="/report"
            className="px-4 py-2.5 rounded-xl bg-white text-navy-900 text-xs sm:text-sm font-bold hover:bg-blue-50 transition-colors inline-flex items-center gap-1.5 shadow-sm shrink-0"
          >
            <Activity className="w-4 h-4 text-blue-700" />
            Log Citizen Report on CityPulse
          </Link>
        </div>
      </div>

      {/* Clear Distinction & Affiliation Disclaimer */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 card-surface p-4 border-blue-200 bg-blue-50/60 flex items-start gap-3 text-xs text-slate-700">
          <ShieldAlert className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-navy-900">Official Disclaimer:</span>{' '}
            These are independent government platforms. This website is an information and monitoring platform and is not officially affiliated with the Government of Uttar Pradesh.
          </div>
        </div>

        <div className="lg:col-span-5 card-surface p-4 border-slate-200 bg-white flex items-start gap-3 text-xs text-slate-700">
          <Info className="w-4 h-4 text-navy-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-navy-900">Source Distinction:</span>{' '}
            Links below open external state portals directly. CityPulse does not claim live government database integration or fabricate official metrics.
          </div>
        </div>
      </div>

      {/* Dynamic Dashboard Summary (Computed from GOVERNMENT_PORTALS) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5 flex items-start justify-between border-t-4 border-t-navy-900">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Total Government Portals Listed
            </div>
            <div className="text-3xl font-bold text-navy-900 mt-1.5" data-testid="summary-total-portals">
              {summaryMetrics.totalPortals}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Verified UP state platforms</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-navy-900/10 text-navy-900 flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between border-t-4 border-t-amber-500">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Road Complaint Portal
            </div>
            <div className="text-3xl font-bold text-amber-700 mt-1.5" data-testid="summary-complaint-portals">
              {summaryMetrics.complaintPortals}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Public grievance &amp; tracking</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <MessageSquareWarning className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between border-t-4 border-t-blue-600">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Road Mapping Portal
            </div>
            <div className="text-3xl font-bold text-blue-700 mt-1.5" data-testid="summary-mapping-portals">
              {summaryMetrics.mappingPortals}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Statewide GIS road data</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <MapIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between border-t-4 border-t-teal-600">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Infrastructure Monitoring Portal
            </div>
            <div className="text-3xl font-bold text-teal-700 mt-1.5" data-testid="summary-monitoring-portals">
              {summaryMetrics.monitoringAndInfraPortals}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Works, Nigrani &amp; restoration</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar & Category Filters */}
      <div className="card-surface p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-lg">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search portals by name, department, feature, or URL..."
            aria-label="Search government road portals"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-600 focus:outline-none text-sm text-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter portals by category">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {category} ({categoryCounts[category]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Government Portal Cards Grid */}
      {filteredPortals.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-2">
          <div className="text-sm font-semibold text-slate-800">No government portals match your search or category filter.</div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
            }}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPortals.map((portal) => {
            const Icon = portal.icon;
            return (
              <article
                key={portal.id}
                className="card-surface p-6 flex flex-col justify-between gap-5 hover:border-blue-300 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-11 h-11 rounded-xl bg-navy-900 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Icon className="w-5 h-5 text-blue-300" />
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${CATEGORY_BADGE_STYLES[portal.category]}`}
                    >
                      {portal.category}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-navy-900 leading-snug">{portal.name}</h2>
                    <div className="text-xs font-semibold text-blue-700">{portal.department}</div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{portal.description}</p>

                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Main Features
                    </div>
                    <ul className="space-y-1.5">
                      {portal.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] font-mono text-slate-600 truncate">
                    {portal.url}
                  </div>
                  <a
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-navy-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    <span>Visit Official Portal</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* How Government Portals Help You */}
      <section className="card-surface p-6 space-y-5 border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy-900">How Government Portals Help You</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Choose the right Uttar Pradesh platform alongside CityPulse depending on what action you need.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
            Citizen Reference Guide
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Eye className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-navy-900">1. Report Potholes</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Use <strong>UP PWD Nigrani</strong> for geotagged road condition feedback and <strong>UP Jansunwai</strong> to register formal road complaints, alongside CityPulse&apos;s Lucknow Pothole Map for community visibility.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="w-9 h-9 rounded-lg bg-amber-600 text-white flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-navy-900">2. Track Complaints</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Visit the <strong>UP Jansunwai Portal</strong> to check official grievance status, see which department received your complaint, and submit follow-ups on unresolved road issues.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="w-9 h-9 rounded-lg bg-navy-900 text-white flex items-center justify-center">
              <FileSearch className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-navy-900">3. Access Road Information</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Explore the <strong>UP PWD GIS Portal (OneMap UP)</strong> to inspect Uttar Pradesh&apos;s mapped road network, road categories, and geographical infrastructure layers.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <HardHat className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-navy-900">4. Development &amp; Maintenance</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Consult <strong>UP PWD Works Monitoring / Chanakya</strong> for departmental road works and contractor tracking, and <strong>Jal Jeevan Mission UP</strong> for rural pipeline-related road restoration updates.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
