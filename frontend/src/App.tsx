import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WeatherProvider } from './context/WeatherContext';
import { CivicIntelligenceProvider } from './context/CivicIntelligenceContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { CitizenDashboard } from './pages/CitizenDashboard';
import { ReportProblemPage } from './pages/ReportProblemPage';
import { CityMapPage } from './pages/CityMapPage';
import { IssueDetailsPage } from './pages/IssueDetailsPage';
import { MyReportsPage } from './pages/MyReportsPage';
import { AuthorityDashboard } from './pages/AuthorityDashboard';
import { DepartmentManagementPage } from './pages/DepartmentManagementPage';
import { FieldWorkerDashboard } from './pages/FieldWorkerDashboard';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { ProfileNotificationsPage } from './pages/ProfileNotificationsPage';
import { RoadIssuesPage } from './pages/RoadIssuesPage';
import { AccidentReportsPage } from './pages/AccidentReportsPage';
import { NewsUpdatesPage } from './pages/NewsUpdatesPage';
import { RepairTrackingPage } from './pages/RepairTrackingPage';
import { EmergencyAssistancePage } from './pages/EmergencyAssistancePage';
import { BlackspotsPage } from './pages/BlackspotsPage';
import { HazardsPage } from './pages/HazardsPage';
import { PotholesPage } from './pages/PotholesPage';
import { GovernmentPortalsPage } from './pages/GovernmentPortalsPage';
import { WeatherSafetyPage } from './pages/WeatherSafetyPage';
import { ReportGuardPage } from './pages/ReportGuardPage';
import { CivicTrustPage } from './pages/CivicTrustPage';
import { DuplicateDetectionPage } from './pages/DuplicateDetectionPage';
import { AccountabilityPage } from './pages/AccountabilityPage';
import { RoleName } from './types/citypulse';

const RequireRole: React.FC<{ roles?: RoleName[]; children: React.ReactNode }> = ({ roles, children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <AuthProvider>
      <WeatherProvider>
        <CivicIntelligenceProvider>
          <BrowserRouter>
          <Layout>
            <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/emergency" element={<EmergencyAssistancePage />} />
            <Route path="/blackspots" element={<BlackspotsPage />} />
            <Route path="/hazards" element={<HazardsPage />} />
            <Route path="/potholes" element={<PotholesPage />} />
            <Route path="/map" element={<CityMapPage />} />
            <Route path="/report" element={<ReportProblemPage />} />
            <Route path="/issues" element={<RoadIssuesPage />} />
            <Route path="/issues/:id" element={<IssueDetailsPage />} />
            <Route path="/accidents" element={<AccidentReportsPage />} />
            <Route path="/news" element={<NewsUpdatesPage />} />
            <Route path="/repairs" element={<RepairTrackingPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/weather-safety" element={<WeatherSafetyPage />} />
            <Route path="/government-portals" element={<GovernmentPortalsPage />} />
            <Route path="/reportguard" element={<ReportGuardPage />} />
            <Route path="/trust-score" element={<CivicTrustPage />} />
            <Route path="/duplicates" element={<DuplicateDetectionPage />} />
            <Route path="/accountability" element={<AccountabilityPage />} />

            <Route
              path="/citizen"
              element={
                <RequireRole roles={['CITIZEN', 'SUPER_ADMIN']}>
                  <CitizenDashboard />
                </RequireRole>
              }
            />
            <Route
              path="/my-reports"
              element={
                <RequireRole>
                  <MyReportsPage />
                </RequireRole>
              }
            />
            <Route
              path="/authority"
              element={
                <RequireRole roles={['MUNICIPAL_AUTHORITY', 'SUPER_ADMIN']}>
                  <AuthorityDashboard />
                </RequireRole>
              }
            />
            <Route
              path="/departments"
              element={
                <RequireRole roles={['MUNICIPAL_AUTHORITY', 'SUPER_ADMIN']}>
                  <DepartmentManagementPage />
                </RequireRole>
              }
            />
            <Route
              path="/worker"
              element={
                <RequireRole roles={['FIELD_WORKER', 'SUPER_ADMIN']}>
                  <FieldWorkerDashboard />
                </RequireRole>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireRole roles={['SUPER_ADMIN']}>
                  <SuperAdminDashboard />
                </RequireRole>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireRole>
                  <ProfileNotificationsPage />
                </RequireRole>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
        </CivicIntelligenceProvider>
      </WeatherProvider>
    </AuthProvider>
  );
}

export default App;
