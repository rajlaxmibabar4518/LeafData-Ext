
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  Navigate,
  useNavigate
} from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import ConfigurePipeline from "./pages/ConfigurePipeline";
import RunPipeline from "./pages/RunPipeline";
import Results from "./pages/Results";
import History from "./pages/History";
import Chatbot from "./pages/Chatbot";
import FileMigration from "./pages/FileMigration";
import Performance from "./pages/Performance";
import Login from "./pages/Login";

import "./App.css";


function Navigation() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("user");
    navigate("/login");
  };

  const user = JSON.parse(
    sessionStorage.getItem("user") || "{}"
  );

  return (
    <nav className="main-navigation">

      <Link to="/chatbot" className={location.pathname === "/chatbot" ? "nav-item active" : "nav-item"}>
        <span className="nav-icon">🤖</span>
        <span>AI Chatbot</span>
      </Link>

      <Link to="/" className={location.pathname === "/" ? "nav-item active" : "nav-item"}>
        <span className="nav-icon">⌂</span>
        <span>Dashboard</span>
      </Link>

      <Link to="/configure" className={location.pathname === "/configure" ? "nav-item active" : "nav-item"}>
        <span className="nav-icon">⚙</span>
        <span>Configure Pipeline</span>
      </Link>

      <Link to="/run" className={location.pathname === "/run" ? "nav-item active" : "nav-item"}>
        <span className="nav-icon">▶</span>
        <span>Run Pipeline</span>
      </Link>

      <Link to="/files" className={location.pathname === "/files" ? "nav-item active" : "nav-item"}>
        <span className="nav-icon">📁</span>
        <span>File Migration</span>
      </Link>

      <Link to="/results" className={location.pathname === "/results" ? "nav-item active" : "nav-item"}>
        <span className="nav-icon">▥</span>
        <span>Results</span>
      </Link>

      <Link to="/history" className={location.pathname === "/history" ? "nav-item active" : "nav-item"}>
        <span className="nav-icon">◷</span>
        <span>History</span>
      </Link>

      <Link
        to="/performance"
        className={
          location.pathname === "/performance"
            ? "nav-item active"
            : "nav-item"
        }
      >
        <span className="nav-icon">📊</span>
        <span>Performance Evaluation</span>
      </Link>

      <div className="nav-divider"></div>

      <div className="profile">

        <div className="profile-circle">
          {(user.name || "U").charAt(0).toUpperCase()}
        </div>

        <div className="profile-info">
          <strong>{user.name || "User"}</strong>
          <span>{user.email || "Logged in"}</span>
        </div>

        <button
          type="button"
          className="logout-button"
          onClick={handleLogout}
        >
          Logout
        </button>

      </div>

    </nav>
  );
}


function ProtectedLayout() {
  const token = sessionStorage.getItem("access_token");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app">

      <header className="hero-header">

        <div className="brand-section">

          <div className="leaf-logo">
            <span>🌿</span>
          </div>

          <div className="brand-text">

            <h1>LeafData-Ext</h1>

            <p>Data Migration Pipeline</p>

            <div className="process-text">
              <span>Extract</span>
              <b>•</b>
              <span>Transform</span>
              <b>•</b>
              <span>Validate</span>
              <b>•</b>
              <span>Migrate</span>
            </div>

          </div>

        </div>

        <div className="hero-right">

          <div className="hero-message">

            <h2>
              Move Your Data
              <br />
              To a Better Future
            </h2>

            <div className="hero-tags">
              Flexible
              <span>•</span>
              Reliable
              <span>•</span>
              Automated
            </div>

          </div>

          <div className="migration-visual">

            <div className="database-icon">◉</div>
            <div className="migration-arrows">»»</div>
            <div className="file-icon">▤</div>
            <div className="cloud-icon">☁</div>

          </div>

        </div>

      </header>

      <Navigation />

      <main className="main-content">

        <Routes>

          <Route path="/" element={<Dashboard />} />
          <Route path="/chatbot" element={<Chatbot />} />
          <Route path="/configure" element={<ConfigurePipeline />} />
          <Route path="/run" element={<RunPipeline />} />
          <Route path="/files" element={<FileMigration />} />
          <Route path="/results" element={<Results />} />
          <Route path="/history" element={<History />} />
          <Route path="/performance" element={<Performance />} />

        </Routes>

      </main>

    </div>
  );
}


function App() {
  return (
    <BrowserRouter>

      <Routes>

        <Route path="/login" element={<Login />} />

        <Route path="/*" element={<ProtectedLayout />} />

      </Routes>

    </BrowserRouter>
  );
}

export default App;
