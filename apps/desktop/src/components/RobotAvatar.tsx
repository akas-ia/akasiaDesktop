export function RobotAvatar() {
  return (
    <div className="robot-wrap" aria-label="Mascotte NOVA, illustration temporaire">
      <div className="robot-shadow" />
      <div className="robot">
        <div className="antenna"><i /></div>
        <div className="robot-ear left" />
        <div className="robot-ear right" />
        <div className="robot-head">
          <div className="face">
            <span className="eye" /><span className="eye" />
            <span className="mouth" />
          </div>
        </div>
        <div className="robot-body"><span className="core" /></div>
      </div>
    </div>
  );
}
