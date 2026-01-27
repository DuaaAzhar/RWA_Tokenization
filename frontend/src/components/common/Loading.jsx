export default function Loading({ size = 'md', text = '' }) {
  const sizes = {
    sm: 'w-5 h-5',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  };

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className={`${sizes[size]} relative`}>
        <div className="absolute inset-0 rounded-full border-2 dark:border-dark-700 border-gray-300"></div>
        <div className="absolute inset-0 rounded-full border-2 border-primary-500 border-t-transparent animate-spin"></div>
      </div>
      {text && <p className="mt-4 dark:text-dark-400 text-gray-500 text-sm">{text}</p>}
    </div>
  );
}

export function LoadingOverlay({ text = 'Loading...' }) {
  return (
    <div className="fixed inset-0 dark:bg-dark-950/80 bg-white/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="text-center">
        <div className="w-16 h-16 relative mx-auto mb-4">
          <div className="absolute inset-0 rounded-full border-4 dark:border-dark-700 border-gray-300"></div>
          <div className="absolute inset-0 rounded-full border-4 border-primary-500 border-t-transparent animate-spin"></div>
        </div>
        <p className="dark:text-white text-gray-900 font-medium">{text}</p>
      </div>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return (
    <div className={`animate-pulse dark:bg-dark-800 bg-gray-200 rounded-lg ${className}`}></div>
  );
}

export function AssetCardSkeleton() {
  return (
    <div className="card">
      <Skeleton className="h-48 -mx-6 -mt-6 mb-4 rounded-t-2xl rounded-b-none" />
      <Skeleton className="h-6 w-3/4 mb-2" />
      <Skeleton className="h-4 w-full mb-1" />
      <Skeleton className="h-4 w-2/3 mb-4" />
      <div className="grid grid-cols-2 gap-4 pt-4 border-t dark:border-dark-800 border-gray-200">
        <div>
          <Skeleton className="h-3 w-16 mb-1" />
          <Skeleton className="h-5 w-24" />
        </div>
        <div>
          <Skeleton className="h-3 w-16 mb-1" />
          <Skeleton className="h-5 w-20" />
        </div>
      </div>
    </div>
  );
}
