import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="mx-auto mt-24 max-w-md text-center">
      <p className="text-mono-data text-primary">404</p>
      <h1 className="text-headline-lg text-on-surface mt-2">Page not found</h1>
      <p className="text-body-md text-on-surface-variant mt-2">
        The page you are looking for does not exist or was moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2 text-label-md text-on-primary hover:bg-primary-container"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
