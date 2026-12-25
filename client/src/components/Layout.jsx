import Navbar from './Navbar';

export default function Layout({ children }) {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-container">{children}</main>
      <footer className="footer">
        <strong>PrepPulse</strong> — Smart Online Examination &amp; Placement Preparation System · MCA Major Project (MERN Stack) · SRS v1.3
      </footer>
    </div>
  );
}
