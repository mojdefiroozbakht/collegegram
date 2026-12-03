import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import GuestRoute from './components/layout/GuestRoute';
import ProtectedRoute from './components/layout/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import HomePage from './pages/HomePage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import LoginOtpPage from './pages/LoginOtpPage';
import OwnProfilePage from './pages/OwnProfilePage';
import { CreatePostProvider } from './context/CreatePostContext';
import UserProfilePage from './pages/UserProfilePage';
import ExplorePage from './pages/ExplorePage';
import TagPostsPage from './pages/TagPostsPage';
import { PostDetailProvider } from './context/PostDetailContext';
import { EditPostProvider } from './context/EditPostContext';
import PostPage from './pages/PostPage';
import { StoriesProvider } from './context/StoriesContext';
import { NotificationsProvider } from './context/NotificationsContext';
import NotificationsPage from './pages/NotificationsPage';
import ChatPage from './pages/ChatPage';
import ShareLinkCopiedPage from './pages/ShareLinkCopiedPage';
import ShareSendPage from './pages/ShareSendPage';
import PublicPostPage from './pages/PublicPostPage';



const guest = (page: ReactNode) => <GuestRoute>{page}</GuestRoute>;
const protect = (page: ReactNode) => <ProtectedRoute>{page}</ProtectedRoute>;

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationsProvider>
          <CreatePostProvider>
            <EditPostProvider>
            <PostDetailProvider>
              <StoriesProvider>
                <Routes>
                  <Route path="/" element={<Navigate to="/home" replace />} />
                  <Route path="/login" element={guest(<LoginPage />)} />
                  <Route path="/login/otp" element={guest(<LoginOtpPage />)} />
                  <Route path="/forgot-password" element={guest(<ForgotPasswordPage />)} />
                  <Route path="/reset-password" element={guest(<ResetPasswordPage />)} />
                  <Route path="/register" element={guest(<RegisterPage />)} />
                  <Route path="/verify-email" element={guest(<VerifyEmailPage />)} />
                  <Route path="/home" element={protect(<HomePage />)} />
                  <Route path="/home/share-link-copied" element={protect(<ShareLinkCopiedPage />)} />
                  <Route path="/home/share-send" element={protect(<ShareSendPage />)} />
                  <Route path="/p/:publicId" element={protect(<PublicPostPage />)} />
                  <Route path="/explore" element={protect(<ExplorePage />)} />
                  <Route path="/search" element={protect(<ExplorePage />)} />
                  <Route path="/explore/tag/:name" element={protect(<TagPostsPage />)} />
                  <Route path="/p/:publicId" element={protect(<PostPage />)} />
                  <Route path="/notifications" element={protect(<NotificationsPage />)} />
                  <Route path="/profile" element={protect(<OwnProfilePage />)} />
                  <Route path="/users/:username" element={protect(<UserProfilePage />)} />
                  <Route path="/messages" element={protect(<ChatPage />)} />
                  <Route path="/messages/:conversationId" element={protect(<ChatPage />)} />
                  <Route path="*" element={<Navigate to="/home" replace />} />
                </Routes>
              </StoriesProvider>
            </PostDetailProvider>
            </EditPostProvider>
          </CreatePostProvider>
        </NotificationsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
