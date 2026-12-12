import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { isFirebaseConfigured } from './lib/firebase';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicOnlyRoute } from './components/PublicOnlyRoute';
import { LoginPage } from './pages/LoginPage';
import { SignUpPage } from './pages/SignUpPage';

function FirebaseMissingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6 dark:bg-slate-950">
      <div className="max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Firebase Configuration Needed
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Copy <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">.env.example</code> to{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">.env</code> and add your Firebase Web App credentials (Auth, Firestore, and Realtime Database), then restart the dev server. See{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">README.md</code> for step-by-step instructions.
        </p>
      </div>
    </div>
  );
}

export function App() {
  if (!isFirebaseConfigured) {
    return (
      <ThemeProvider>
        <FirebaseMissingScreen />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <PublicOnlyRoute>
                  <SignUpPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <div className="p-6 text-slate-900 dark:text-white">
                    Chat screen loading...
                  </div>
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
