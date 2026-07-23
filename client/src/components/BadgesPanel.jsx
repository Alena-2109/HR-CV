import { Card, Button } from "react-bootstrap";

// Achievement panel. The SVG is generated server-side and can be downloaded.
export default function BadgesPanel({ userId }) {
  if (!userId) return null;
  const src = `/api/users/${userId}/badges.svg`;
  return (
    <Card body className="mt-3">
      <div className="d-flex align-items-center mb-2">
        <h6 className="mb-0 me-auto">Achievements</h6>
        <Button size="sm" variant="outline-secondary" href={src} download={`badges-${userId}.svg`}>Download SVG</Button>
      </div>
      {/* Cache-bust so the panel refreshes as stats change. */}
      <img src={src} alt="Achievements" style={{ maxWidth: "100%" }} />
    </Card>
  );
}
