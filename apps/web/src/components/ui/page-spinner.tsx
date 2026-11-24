export function PageSpinner() {
  return (
    <div className="flex items-center justify-center p-12" role="status">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand"></div>
    </div>
  );
}
