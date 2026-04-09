interface ErrorMessageProps {
  message: string | null;
}

export function ErrorMessage({ message }: ErrorMessageProps) {
  if (!message) return null;

  return (
    <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20">
      <p className="text-sm text-destructive">{message}</p>
    </div>
  );
}
