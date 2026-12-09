import { Link } from "react-router-dom";

/**
 * "We already sent you a code" on the first step of a login, sign-up or invite, when this device
 * still has that step saved (FlowContext / flowStore): no need to send another code.
 */
export function ResumeCodeNotice({ to, sentTo }: { to: string; sentTo?: string }) {
  return (
    <div className="resume-code" role="status">
      <p className="resume-code__text">
        <strong>We already sent you a code{sentTo ? ` (${sentTo})` : ""}.</strong> Enter it instead of asking for a new one.
      </p>
      <Link to={to} className="resume-code__btn">
        Enter the code
      </Link>
    </div>
  );
}
