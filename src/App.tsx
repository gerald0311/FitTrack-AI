import { createHashRouter, RouterProvider } from 'react-router-dom';
import { FeedbackProvider } from './components/feedback/FeedbackProvider';
import { AppLayout } from './layouts/AppLayout';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DashboardPage } from './pages/DashboardPage';
import { FoodPage } from './pages/FoodPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SettingsPage } from './pages/SettingsPage';
import { WeightPage } from './pages/WeightPage';
import { WorkoutPage } from './pages/WorkoutPage';

/**
 * Hash routing (#/food, #/weight …) works on GitHub Pages without server rewrites,
 * so refreshing any page or opening it from the Home Screen never 404s.
 */
const router = createHashRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'food', element: <FoodPage /> },
      { path: 'weight', element: <WeightPage /> },
      { path: 'workout', element: <WorkoutPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return (
    <FeedbackProvider>
      <RouterProvider router={router} />
    </FeedbackProvider>
  );
}
