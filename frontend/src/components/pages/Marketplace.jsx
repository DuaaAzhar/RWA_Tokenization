import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  MagnifyingGlassIcon,
  FunnelIcon,
  Squares2X2Icon,
  ListBulletIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';
import { assetAPI } from '../../services/api';
import AssetCard from '../common/AssetCard';
import { AssetCardSkeleton } from '../common/Loading';

const assetTypes = [
  { value: '', label: 'All Types' },
  { value: 'RealEstate', label: 'Real Estate' },
  { value: 'Commodity', label: 'Commodities' },
  { value: 'Bond', label: 'Bonds' },
  { value: 'PrivateCredit', label: 'Private Credit' },
  { value: 'Equity', label: 'Equity' },
  { value: 'Other', label: 'Other' },
];

const sortOptions = [
  { value: 'createdAt:desc', label: 'Newest First' },
  { value: 'createdAt:asc', label: 'Oldest First' },
  { value: 'totalValue:desc', label: 'Highest Value' },
  { value: 'totalValue:asc', label: 'Lowest Value' },
  { value: 'yieldRate:desc', label: 'Highest Yield' },
  { value: 'likes:desc', label: 'Most Popular' },
];

export default function Marketplace() {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [assetType, setAssetType] = useState('');
  const [sortBy, setSortBy] = useState('createdAt:desc');
  const [viewMode, setViewMode] = useState('grid');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetchAssets();
  }, [assetType, sortBy, page]);

  const fetchAssets = async () => {
    setLoading(true);
    try {
      const [sortField, sortOrder] = sortBy.split(':');
      const { data } = await assetAPI.getAll({
        page,
        limit: 12,
        assetType: assetType || undefined,
        sortBy: sortField,
        sortOrder,
        search: search || undefined,
      });
      setAssets(data.assets || []);
      setPagination(data.pagination || { total: 0, pages: 1 });
    } catch (error) {
      console.error('Failed to fetch assets:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchAssets();
  };

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-display font-bold mb-2 dark:text-white text-gray-900">Marketplace</h1>
          <p className="dark:text-dark-400 text-gray-600">
            Discover and invest in tokenized real-world assets
          </p>
        </motion.div>

        {/* Search and Filters */}
        <div className="mb-8 space-y-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <form onSubmit={handleSearch} className="flex-1">
              <div className="relative">
                <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 dark:text-dark-500 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search assets..."
                  className="input pl-12"
                />
              </div>
            </form>

            {/* Filters */}
            <div className="flex gap-4">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="btn-secondary flex items-center space-x-2 lg:hidden"
              >
                <FunnelIcon className="w-5 h-5" />
                <span>Filters</span>
              </button>

              {/* Asset Type */}
              <div className="hidden lg:block relative">
                <select
                  value={assetType}
                  onChange={(e) => {
                    setAssetType(e.target.value);
                    setPage(1);
                  }}
                  className="input pr-10 appearance-none cursor-pointer"
                >
                  {assetTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 dark:text-dark-500 text-gray-400 pointer-events-none" />
              </div>

              {/* Sort */}
              <div className="hidden lg:block relative">
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="input pr-10 appearance-none cursor-pointer"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 dark:text-dark-500 text-gray-400 pointer-events-none" />
              </div>

              {/* View Toggle */}
              <div className="hidden sm:flex items-center dark:bg-dark-800 bg-gray-100 rounded-xl p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg ${
                    viewMode === 'grid'
                      ? 'dark:bg-dark-700 bg-white dark:text-white text-gray-900 shadow-sm'
                      : 'dark:text-dark-500 text-gray-400 dark:hover:text-white hover:text-gray-900'
                  }`}
                >
                  <Squares2X2Icon className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg ${
                    viewMode === 'list'
                      ? 'dark:bg-dark-700 bg-white dark:text-white text-gray-900 shadow-sm'
                      : 'dark:text-dark-500 text-gray-400 dark:hover:text-white hover:text-gray-900'
                  }`}
                >
                  <ListBulletIcon className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Filters */}
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden grid grid-cols-2 gap-4 p-4 dark:bg-dark-900 bg-gray-100 rounded-xl"
            >
              <div>
                <label className="label">Asset Type</label>
                <select
                  value={assetType}
                  onChange={(e) => {
                    setAssetType(e.target.value);
                    setPage(1);
                  }}
                  className="input"
                >
                  {assetTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Sort By</label>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="input"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </motion.div>
          )}
        </div>

        {/* Results Count */}
        <div className="mb-6">
          <p className="dark:text-dark-500 text-gray-500">
            Showing {assets.length} of {pagination.total} assets
          </p>
        </div>

        {/* Asset Grid */}
        {loading ? (
          <div className={`grid ${viewMode === 'grid' ? 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1'} gap-6`}>
            {[...Array(8)].map((_, i) => (
              <AssetCardSkeleton key={i} />
            ))}
          </div>
        ) : assets.length > 0 ? (
          <div className={`grid ${viewMode === 'grid' ? 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1'} gap-6`}>
            {assets.map((asset, index) => (
              <AssetCard key={asset._id} asset={asset} index={index} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <p className="dark:text-dark-400 text-gray-600 text-lg">No assets found</p>
            <p className="dark:text-dark-500 text-gray-500 text-sm mt-2">
              Try adjusting your filters or search query
            </p>
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="mt-8 flex justify-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="btn-secondary px-4 py-2 disabled:opacity-50"
            >
              Previous
            </button>
            <div className="flex items-center gap-2">
              {[...Array(Math.min(5, pagination.pages))].map((_, i) => {
                const pageNum = i + 1;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`w-10 h-10 rounded-lg font-medium ${
                      page === pageNum
                        ? 'bg-primary-500 text-white'
                        : 'dark:bg-dark-800 bg-gray-100 dark:text-dark-400 text-gray-600 dark:hover:bg-dark-700 hover:bg-gray-200'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              {pagination.pages > 5 && <span className="dark:text-dark-500 text-gray-500">...</span>}
            </div>
            <button
              onClick={() => setPage(Math.min(pagination.pages, page + 1))}
              disabled={page === pagination.pages}
              className="btn-secondary px-4 py-2 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
