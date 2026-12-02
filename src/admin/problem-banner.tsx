export function ProblemBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="admin-problem" role="alert">
      <p>{message}</p>
      <button type="button" onClick={onDismiss}>Dismiss</button>
    </div>
  );
}
