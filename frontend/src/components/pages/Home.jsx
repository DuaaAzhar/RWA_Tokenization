import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CubeIcon,
  BuildingOffice2Icon,
  BanknotesIcon,
  ChartBarIcon,
  ShieldCheckIcon,
  GlobeAltIcon,
  ArrowRightIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { useWallet } from '../../context/WalletContext';
import { assetAPI } from '../../services/api';
import AssetCard from '../common/AssetCard';
import StatsCard from '../common/StatsCard';
import { AssetCardSkeleton } from '../common/Loading';

const features = [
  {
    icon: BuildingOffice2Icon,
    title: 'Real Estate',
    description: 'Invest in premium properties worldwide with fractional ownership',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    icon: CubeIcon,
    title: 'Commodities',
    description: 'Access tokenized gold, silver, and other precious commodities',
    color: 'from-yellow-500 to-orange-500',
  },
  {
    icon: BanknotesIcon,
    title: 'Bonds & Credit',
    description: 'Earn stable yields from tokenized bonds and private credit',
    color: 'from-green-500 to-emerald-500',
  },
  {
    icon: ChartBarIcon,
    title: 'Equity',
    description: 'Participate in tokenized company equity and revenue shares',
    color: 'from-purple-500 to-violet-500',
  },
];

const benefits = [
  {
    icon: ShieldCheckIcon,
    title: 'Secure & Compliant',
    description: 'KYC/AML verified platform with smart contract security audits',
  },
  {
    icon: GlobeAltIcon,
    title: 'Global Access',
    description: 'Invest in assets worldwide with 24/7 trading availability',
  },
  {
    icon: SparklesIcon,
    title: 'Fractional Ownership',
    description: 'Start investing with as little as $50 in premium assets',
  },
];

export default function Home() {
  const { connectWallet, account } = useWallet();
  const [featuredAssets, setFeaturedAssets] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [featuredRes, statsRes] = await Promise.allSettled([
          assetAPI.getFeatured(),
          assetAPI.getStats(),
        ]);

        if (featuredRes.status === 'fulfilled') {
          setFeaturedAssets(featuredRes.value.data.assets || []);
        }
        if (statsRes.status === 'fulfilled') {
          setStats(statsRes.value.data);
        }
      } catch (error) {
        console.error('Failed to fetch home data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const formatLargeNumber = (num) => {
    if (!num) return '$0';
    // Convert from wei if the number is extremely large (has 18+ decimals)
    let value = typeof num === 'string' ? parseFloat(num) : num;
    if (value > 1e15) {
      value = value / 1e18; // Convert from wei
    }
    if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
    if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
    if (value >= 1e3) return `$${(value / 1e3).toFixed(2)}K`;
    return `$${value.toFixed(2)}`;
  };

  return (
    <div className="overflow-hidden">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center">
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-to-b from-primary-500/10 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-accent-500/10 via-transparent to-transparent" />

        {/* Animated shapes */}
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary-500/20 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-accent-500/20 rounded-full blur-3xl animate-pulse-slow" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
            >
              <span className="inline-flex items-center px-4 py-2 rounded-full bg-primary-500/20 text-primary-400 text-sm font-medium mb-6">
                <SparklesIcon className="w-4 h-4 mr-2" />
                The Future of Asset Investment
              </span>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold mb-6">
                Tokenize & Invest in{' '}
                <span className="gradient-text">Real World Assets</span>
              </h1>

              <p className="text-xl dark:text-dark-400 text-gray-600 mb-8 max-w-xl">
                Access premium real estate, commodities, bonds, and more through blockchain technology.
                Start investing with fractional ownership from just $50.
              </p>

              <div className="flex flex-col sm:flex-row gap-4">
                {account ? (
                  <Link to="/marketplace" className="btn-primary inline-flex items-center justify-center">
                    Explore Marketplace
                    <ArrowRightIcon className="w-5 h-5 ml-2" />
                  </Link>
                ) : (
                  <button onClick={connectWallet} className="btn-primary inline-flex items-center justify-center">
                    Get Started
                    <ArrowRightIcon className="w-5 h-5 ml-2" />
                  </button>
                )}
                <Link to="/marketplace" className="btn-secondary inline-flex items-center justify-center">
                  View Assets
                </Link>
              </div>

              {/* Quick stats */}
              <div className="grid grid-cols-3 gap-8 mt-12 pt-12 border-t dark:border-dark-800 border-gray-200">
                <div className="text-center sm:text-left">
                  <p className="text-2xl sm:text-3xl font-bold dark:text-white text-gray-900">
                    {formatLargeNumber(stats?.totalValue || 0)}
                  </p>
                  <p className="dark:text-dark-500 text-gray-500 text-sm mt-1">Total Value Locked</p>
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-2xl sm:text-3xl font-bold dark:text-white text-gray-900">
                    {stats?.totalAssets || 0}+
                  </p>
                  <p className="dark:text-dark-500 text-gray-500 text-sm mt-1">Assets Tokenized</p>
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-2xl sm:text-3xl font-bold dark:text-white text-gray-900">
                    18.5%
                  </p>
                  <p className="dark:text-dark-500 text-gray-500 text-sm mt-1">Avg Returns 2024</p>
                </div>
              </div>
            </motion.div>

            {/* Hero visual */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative hidden lg:block"
            >
              <div className="relative w-full aspect-square">
                {/* Rotating rings */}
                <div className="absolute inset-0 rounded-full border dark:border-dark-700 border-gray-300 animate-[spin_20s_linear_infinite]" />
                <div className="absolute inset-8 rounded-full border dark:border-dark-700 border-gray-300 animate-[spin_15s_linear_infinite_reverse]" />
                <div className="absolute inset-16 rounded-full border dark:border-dark-700 border-gray-300 animate-[spin_10s_linear_infinite]" />

                {/* Center icon */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-32 h-32 rounded-2xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center glow">
                    <CubeIcon className="w-16 h-16 text-white" />
                  </div>
                </div>

                {/* Floating icons */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center animate-float">
                    <BuildingOffice2Icon className="w-8 h-8 text-white" />
                  </div>
                </div>
                <div className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2">
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center animate-float" style={{ animationDelay: '1s' }}>
                    <CubeIcon className="w-8 h-8 text-white" />
                  </div>
                </div>
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2">
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center animate-float" style={{ animationDelay: '2s' }}>
                    <BanknotesIcon className="w-8 h-8 text-white" />
                  </div>
                </div>
                <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2">
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-500 to-violet-500 flex items-center justify-center animate-float" style={{ animationDelay: '3s' }}>
                    <ChartBarIcon className="w-8 h-8 text-white" />
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Asset Types Section */}
      <section className="py-20 dark:bg-dark-900/50 bg-gray-100/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl sm:text-4xl font-display font-bold mb-4 dark:text-white text-gray-900">
              Diverse Asset Classes
            </h2>
            <p className="dark:text-dark-400 text-gray-600 max-w-2xl mx-auto">
              Access a wide range of tokenized real-world assets, each offering unique opportunities for growth and yield.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="card-hover text-center"
              >
                <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center`}>
                  <feature.icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-lg font-semibold mb-2 dark:text-white text-gray-900">{feature.title}</h3>
                <p className="dark:text-dark-400 text-gray-600 text-sm">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Assets Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-12">
            <div>
              <h2 className="text-3xl font-display font-bold mb-2 dark:text-white text-gray-900">Featured Assets</h2>
              <p className="dark:text-dark-400 text-gray-600">Discover trending investment opportunities</p>
            </div>
            <Link to="/marketplace" className="btn-outline hidden sm:inline-flex items-center">
              View All
              <ArrowRightIcon className="w-4 h-4 ml-2" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {loading ? (
              <>
                <AssetCardSkeleton />
                <AssetCardSkeleton />
                <AssetCardSkeleton />
              </>
            ) : featuredAssets.length > 0 ? (
              featuredAssets.slice(0, 6).map((asset, index) => (
                <AssetCard key={asset._id} asset={asset} index={index} />
              ))
            ) : (
              <div className="col-span-3 text-center py-12">
                <CubeIcon className="w-16 h-16 mx-auto dark:text-dark-600 text-gray-400 mb-4" />
                <p className="dark:text-dark-400 text-gray-500">No featured assets available yet</p>
                <Link to="/create" className="btn-primary mt-4 inline-block">
                  Create First Asset
                </Link>
              </div>
            )}
          </div>

          <div className="sm:hidden mt-6">
            <Link to="/marketplace" className="btn-outline w-full flex items-center justify-center">
              View All Assets
              <ArrowRightIcon className="w-4 h-4 ml-2" />
            </Link>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 dark:bg-dark-900/50 bg-gray-100/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl sm:text-4xl font-display font-bold mb-4 dark:text-white text-gray-900">
              Why Choose RWA Hub?
            </h2>
            <p className="dark:text-dark-400 text-gray-600 max-w-2xl mx-auto">
              We're building the most secure and accessible platform for real-world asset investment.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {benefits.map((benefit, index) => (
              <motion.div
                key={benefit.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="card text-center"
              >
                <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-primary-500/20 flex items-center justify-center">
                  <benefit.icon className="w-7 h-7 text-primary-400" />
                </div>
                <h3 className="text-lg font-semibold mb-2 dark:text-white text-gray-900">{benefit.title}</h3>
                <p className="dark:text-dark-400 text-gray-600">{benefit.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-primary-600 to-accent-600 p-8 sm:p-12"
          >
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48cGF0aCBkPSJNMzYgMzRoLTJ2LTRoMnY0em0wLTZoLTJ2LTRoMnY0em0tNiA2aC0ydi00aDJ2NHptMC02aC0ydi00aDJ2NHoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-30" />

            <div className="relative text-center">
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white mb-4">
                Ready to Start Investing?
              </h2>
              <p className="text-white/80 text-lg mb-8 max-w-xl mx-auto">
                Join thousands of investors already accessing premium real-world assets through our platform.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                {account ? (
                  <Link
                    to="/marketplace"
                    className="px-8 py-4 bg-white text-primary-600 font-semibold rounded-xl hover:bg-gray-100 transition-colors"
                  >
                    Browse Marketplace
                  </Link>
                ) : (
                  <button
                    onClick={connectWallet}
                    className="px-8 py-4 bg-white text-primary-600 font-semibold rounded-xl hover:bg-gray-100 transition-colors"
                  >
                    Connect Wallet
                  </button>
                )}
                <Link
                  to="/create"
                  className="px-8 py-4 bg-white/10 text-white font-semibold rounded-xl hover:bg-white/20 transition-colors border border-white/20"
                >
                  Tokenize Your Asset
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
