export function TypingAnimation() {
  return (
    <div className="flex items-center space-x-2 p-4" role="status">
      <div className="flex space-x-1" aria-hidden="true">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/60"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
      <span className="text-sm text-muted-foreground/70">Thinking...</span>
    </div>
  );
}
