import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BuildingOffice2Icon,
  CubeIcon,
  BanknotesIcon,
  DocumentTextIcon,
  ChartBarIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { HeartIcon } from '@heroicons/react/24/solid';

const assetTypeIcons = {
  RealEstate: BuildingOffice2Icon,
  Commodity: CubeIcon,
  Bond: BanknotesIcon,
  PrivateCredit: DocumentTextIcon,
  Equity: ChartBarIcon,
  Other: SparklesIcon,
};

const assetTypeColors = {
  RealEstate: 'from-blue-500 to-cyan-500',
  Commodity: 'from-yellow-500 to-orange-500',
  Bond: 'from-green-500 to-emerald-500',
  PrivateCredit: 'from-purple-500 to-violet-500',
  Equity: 'from-pink-500 to-rose-500',
  Other: 'from-gray-500 to-slate-500',
};

export default function AssetCard({ asset, index = 0 }) {
  const Icon = assetTypeIcons[asset.assetType] || SparklesIcon;
  const gradientColor = assetTypeColors[asset.assetType] || 'from-gray-500 to-slate-500';

  const formatValue = (value) => {
    const num = parseFloat(value) / 1e18;
    if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
    if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
    if (num >= 1e3) return `$${(num / 1e3).toFixed(2)}K`;
    return `$${num.toFixed(2)}`;
  };

  const formatYield = (rate) => {
    return (rate / 100).toFixed(2);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <Link to={`/asset/${asset.tokenAddress || asset._id}`}>
        <div className="card-hover group cursor-pointer overflow-hidden">
          {/* Image */}
          <div className="relative h-48 -mx-6 -mt-6 mb-4 overflow-hidden">
            {asset.images?.[0]?.url ? (
              <img
                src={asset.images[0].url}
                alt={asset.name}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
            ) : (
              <div className={`w-full h-full bg-gradient-to-br ${gradientColor} flex items-center justify-center`}>
                <Icon className="w-16 h-16 text-white/50" />
              </div>
            )}

            {/* Badges */}
            <div className="absolute top-4 left-4 flex gap-2">
              <span className={`badge bg-gradient-to-r ${gradientColor} text-white`}>
                {asset.assetType}
              </span>
              {asset.isVerified && (
                <span className="badge-success">Verified</span>
              )}
            </div>

            {/* Like button */}
            <button className="absolute top-4 right-4 p-2 rounded-full bg-black/30 backdrop-blur-sm dark:text-dark-400 text-white hover:text-red-500 transition-colors">
              <HeartIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div>
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-semibold text-lg dark:text-white text-gray-900 group-hover:text-primary-500 transition-colors line-clamp-1">
                {asset.name}
              </h3>
              <span className="text-xs dark:text-dark-500 text-gray-400">{asset.symbol}</span>
            </div>

            <p className="dark:text-dark-400 text-gray-600 text-sm line-clamp-2 mb-4">
              {asset.shortDescription || asset.description || 'No description available'}
            </p>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-4 pt-4 border-t dark:border-dark-800 border-gray-200">
              <div>
                <p className="text-xs dark:text-dark-500 text-gray-400 mb-1">Total Value</p>
                <p className="font-semibold dark:text-white text-gray-900">{formatValue(asset.totalValue)}</p>
              </div>
              <div>
                <p className="text-xs dark:text-dark-500 text-gray-400 mb-1">Yield</p>
                <p className="font-semibold text-green-500">
                  {asset.yieldRate > 0 ? `${formatYield(asset.yieldRate)}% APY` : 'N/A'}
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between mt-4 pt-4 border-t dark:border-dark-800 border-gray-200">
              <div className="flex items-center space-x-2">
                <div className={`w-6 h-6 rounded-full bg-gradient-to-br ${gradientColor}`} />
                <span className="text-xs dark:text-dark-500 text-gray-400">
                  {asset.creator?.slice(0, 6)}...{asset.creator?.slice(-4)}
                </span>
              </div>
              <span className="text-xs dark:text-dark-500 text-gray-400">
                {asset.tradingStats?.holders || 1} holders
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
