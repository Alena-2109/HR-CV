import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext.jsx";
import Layout from "./components/Layout.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Positions from "./pages/Positions.jsx";
import PositionEdit from "./pages/PositionEdit.jsx";
import PositionView from "./pages/PositionView.jsx";
import Profile from "./pages/Profile.jsx";
import AttributeLibrary from "./pages/AttributeLibrary.jsx";
import CvPage from "./pages/CvPage.jsx";
import Admin from "./pages/Admin.jsx";
import PublicProfile from "./pages/PublicProfile.jsx";
import SearchResults from "./pages/SearchResults.jsx";

function Protected({ children, roles }) {
  const { user, loading, hasRole } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !hasRole(...roles)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/positions" element={<Positions />} />
        <Route path="/positions/new" element={<Protected roles={["RECRUITER"]}><PositionEdit /></Protected>} />
        <Route path="/positions/:id" element={<PositionView />} />
        <Route path="/positions/:id/edit" element={<Protected roles={["RECRUITER"]}><PositionEdit /></Protected>} />
        <Route path="/profile" element={<Protected><Profile /></Protected>} />
        <Route path="/profile/:userId" element={<Protected roles={["ADMIN"]}><Profile /></Protected>} />
        <Route path="/library" element={<Protected roles={["RECRUITER"]}><AttributeLibrary /></Protected>} />
        <Route path="/cv/:id" element={<Protected><CvPage /></Protected>} />
        <Route path="/admin" element={<Protected roles={["ADMIN"]}><Admin /></Protected>} />
        <Route path="/users/:id" element={<Protected><PublicProfile /></Protected>} />
        <Route path="/search" element={<Protected><SearchResults /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
