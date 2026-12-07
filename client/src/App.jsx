import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import MainLayout from '@/layouts/MainLayout';
import { AdminRoute, GuestRoute, ProtectedRoute } from '@/routes/guards';
import { PageLoader } from '@/components/ui';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const LandingPage = lazy(() => import('@/pages/LandingPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'));
const OnboardingPage = lazy(() => import('@/pages/OnboardingPage'));
const HomePage = lazy(() => import('@/pages/HomePage'));
const ExplorePage = lazy(() => import('@/pages/ExplorePage'));
const NewCommunityPage = lazy(() => import('@/pages/communities/NewCommunityPage'));
const CommunityLayout = lazy(() => import('@/pages/community/CommunityLayout'));
const CommunityFeed = lazy(() => import('@/pages/community/CommunityFeed'));
const CommunityEvents = lazy(() => import('@/pages/community/CommunityEvents'));
const CommunityMembers = lazy(() => import('@/pages/community/CommunityMembers'));
const CommunityAbout = lazy(() => import('@/pages/community/CommunityAbout'));
const ManageCommunity = lazy(() => import('@/pages/community/ManageCommunity'));
const MyEventsPage = lazy(() => import('@/pages/events/MyEventsPage'));
const EventDetailPage = lazy(() => import('@/pages/events/EventDetailPage'));
const EventFormPage = lazy(() => import('@/pages/events/EventFormPage'));
const PostDetailPage = lazy(() => import('@/pages/posts/PostDetailPage'));
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage'));
const EditProfilePage = lazy(() => import('@/pages/profile/EditProfilePage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const AdminLayout = lazy(() => import('@/layouts/AdminLayout'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminCommunities = lazy(() => import('@/pages/admin/AdminCommunities'));
const AdminUsers = lazy(() => import('@/pages/admin/AdminUsers'));
const AdminReports = lazy(() => import('@/pages/admin/AdminReports'));
const AdminCategories = lazy(() => import('@/pages/admin/AdminCategories'));

export default function App() {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute allowUnonboarded />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>

          <Route element={<MainLayout />}>
            <Route path="/explore" element={<ExplorePage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/communities/new" element={<NewCommunityPage />} />
              <Route path="/c/:slug" element={<CommunityLayout />}>
                <Route index element={<CommunityFeed />} />
                <Route path="events" element={<CommunityEvents />} />
                <Route path="members" element={<CommunityMembers />} />
                <Route path="about" element={<CommunityAbout />} />
              </Route>
              <Route path="/c/:slug/manage" element={<ManageCommunity />} />
              <Route path="/c/:slug/events/new" element={<EventFormPage />} />
              <Route path="/events" element={<MyEventsPage />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/events/:id/edit" element={<EventFormPage />} />
              <Route path="/posts/:id" element={<PostDetailPage />} />
              <Route path="/u/:id" element={<ProfilePage />} />
              <Route path="/profile/edit" element={<EditProfilePage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/communities" element={<AdminCommunities />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/reports" element={<AdminReports />} />
              <Route path="/admin/categories" element={<AdminCategories />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
