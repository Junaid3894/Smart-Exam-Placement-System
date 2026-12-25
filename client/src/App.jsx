import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import StudentDashboardPage from './pages/StudentDashboardPage';
import PracticePage from './pages/PracticePage';
import PracticeSessionPage from './pages/PracticeSessionPage';
import CompaniesPage from './pages/CompaniesPage';
import MockTestsPage from './pages/MockTestsPage';
import ExamsPage from './pages/ExamsPage';
import ExamInstructionsPage from './pages/ExamInstructionsPage';
import TestAttemptPage from './pages/TestAttemptPage';
import ResultPage from './pages/ResultPage';
import AnalyticsPage from './pages/AnalyticsPage';
import RewardsPage from './pages/RewardsPage';
import PlansPage from './pages/PlansPage';
import ProfilePage from './pages/ProfilePage';
import TeacherDashboardPage from './pages/TeacherDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import CodingPracticePage from './pages/CodingPracticePage';
import CapgeminiMocksPage from './pages/CapgeminiMocksPage';
import CapgeminiAttemptPage from './pages/CapgeminiAttemptPage';
import CapgeminiResultPage from './pages/CapgeminiResultPage';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/companies" element={<CompaniesPage />} />
              <Route path="/mock-tests" element={<MockTestsPage />} />
              <Route path="/plans" element={<PlansPage />} />
              <Route path="/coding" element={<CodingPracticePage />} />
              <Route path="/capgemini" element={<ProtectedRoute><CapgeminiMocksPage /></ProtectedRoute>} />
              <Route path="/capgemini/attempt/:attemptId" element={<ProtectedRoute><CapgeminiAttemptPage /></ProtectedRoute>} />
              <Route path="/capgemini/result/:attemptId" element={<ProtectedRoute><CapgeminiResultPage /></ProtectedRoute>} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute roles={['Student', 'Teacher', 'Admin']}>
                    <StudentDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/practice/session"
                element={
                  <ProtectedRoute>
                    <PracticeSessionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/exams"
                element={
                  <ProtectedRoute>
                    <ExamsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/exams/:examId/instructions"
                element={
                  <ProtectedRoute>
                    <ExamInstructionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/attempt/:kind/:attemptId"
                element={
                  <ProtectedRoute>
                    <TestAttemptPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/results/:id"
                element={
                  <ProtectedRoute>
                    <ResultPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/rewards"
                element={
                  <ProtectedRoute>
                    <RewardsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teacher"
                element={
                  <ProtectedRoute roles={['Teacher', 'Admin']}>
                    <TeacherDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['Admin']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
