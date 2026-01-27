import { useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  UserCircleIcon,
  Cog6ToothIcon,
  ShieldCheckIcon,
  BellIcon,
  DocumentDuplicateIcon,
} from '@heroicons/react/24/outline';
import { useWallet } from '../../context/WalletContext';
import { authAPI } from '../../services/api';

export default function Profile() {
  const { account, user, setUser, formatAddress, connectWallet, isConnecting } = useWallet();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    bio: user?.bio || '',
  });

  const [settings, setSettings] = useState({
    emailNotifications: user?.settings?.emailNotifications ?? true,
    marketingEmails: user?.settings?.marketingEmails ?? false,
  });

  const handleProfileUpdate = async () => {
    setLoading(true);
    try {
      const { data } = await authAPI.updateProfile(formData);
      setUser(data.user);
      toast.success('Profile updated!');
    } catch (error) {
      toast.error('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSettingsUpdate = async () => {
    setLoading(true);
    try {
      const { data } = await authAPI.updateProfile({ settings });
      setUser(data.user);
      toast.success('Settings updated!');
    } catch (error) {
      toast.error('Failed to update settings');
    } finally {
      setLoading(false);
    }
  };

  const copyAddress = () => {
    navigator.clipboard.writeText(account);
    toast.success('Address copied!');
  };

  if (!account) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <UserCircleIcon className="w-16 h-16 mx-auto text-dark-600 mb-4" />
          <h2 className="text-2xl font-bold mb-4">Connect Wallet</h2>
          <p className="text-dark-400 mb-6">Please connect your wallet to view your profile</p>
          <button
            onClick={connectWallet}
            disabled={isConnecting}
            className="btn-primary"
          >
            {isConnecting ? 'Connecting...' : 'Connect Wallet'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt="Avatar"
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <UserCircleIcon className="w-12 h-12 text-white" />
            )}
          </div>
          <h1 className="text-2xl font-bold mb-2">
            {user?.username || formatAddress(account)}
          </h1>
          <button
            onClick={copyAddress}
            className="inline-flex items-center gap-2 text-dark-400 hover:text-white"
          >
            <span>{formatAddress(account)}</span>
            <DocumentDuplicateIcon className="w-4 h-4" />
          </button>

          <div className="flex justify-center gap-3 mt-4">
            {user?.kycStatus === 'verified' ? (
              <span className="badge-success flex items-center gap-1">
                <ShieldCheckIcon className="w-4 h-4" />
                KYC Verified
              </span>
            ) : (
              <span className="badge-warning">KYC Pending</span>
            )}
            <span className="badge bg-dark-800 text-dark-400">
              Member since {new Date(user?.createdAt).toLocaleDateString()}
            </span>
          </div>
        </motion.div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-dark-800">
          {[
            { id: 'profile', label: 'Profile', icon: UserCircleIcon },
            { id: 'settings', label: 'Settings', icon: Cog6ToothIcon },
            { id: 'kyc', label: 'KYC', icon: ShieldCheckIcon },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors relative ${
                activeTab === tab.id
                  ? 'text-white'
                  : 'text-dark-400 hover:text-white'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="profileTab"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
                />
              )}
            </button>
          ))}
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="card"
          >
            <h2 className="text-xl font-semibold mb-6">Profile Information</h2>
            <div className="space-y-6">
              <div>
                <label className="label">Username</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Enter username"
                  className="input"
                />
              </div>
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter email"
                  className="input"
                />
              </div>
              <div>
                <label className="label">Bio</label>
                <textarea
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Tell us about yourself..."
                  rows={4}
                  className="input"
                />
              </div>
              <button
                onClick={handleProfileUpdate}
                disabled={loading}
                className="btn-primary"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </motion.div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="card"
          >
            <h2 className="text-xl font-semibold mb-6">Notification Settings</h2>
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-dark-800 rounded-xl">
                <div className="flex items-center gap-3">
                  <BellIcon className="w-6 h-6 text-primary-400" />
                  <div>
                    <p className="font-medium">Email Notifications</p>
                    <p className="text-sm text-dark-400">
                      Receive updates about your investments
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.emailNotifications}
                    onChange={(e) =>
                      setSettings({ ...settings, emailNotifications: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                </label>
              </div>

              <div className="flex items-center justify-between p-4 bg-dark-800 rounded-xl">
                <div className="flex items-center gap-3">
                  <BellIcon className="w-6 h-6 text-primary-400" />
                  <div>
                    <p className="font-medium">Marketing Emails</p>
                    <p className="text-sm text-dark-400">
                      Receive news about new features and offers
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.marketingEmails}
                    onChange={(e) =>
                      setSettings({ ...settings, marketingEmails: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                </label>
              </div>

              <button
                onClick={handleSettingsUpdate}
                disabled={loading}
                className="btn-primary"
              >
                {loading ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </motion.div>
        )}

        {/* KYC Tab */}
        {activeTab === 'kyc' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="card"
          >
            <h2 className="text-xl font-semibold mb-6">KYC Verification</h2>

            <div className="space-y-6">
              <div className="p-6 bg-dark-800 rounded-xl text-center">
                <ShieldCheckIcon className="w-16 h-16 mx-auto text-primary-400 mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  {user?.kycStatus === 'verified'
                    ? 'KYC Verified'
                    : user?.kycStatus === 'pending'
                    ? 'Verification Pending'
                    : 'Complete KYC Verification'}
                </h3>
                <p className="text-dark-400 mb-4">
                  {user?.kycStatus === 'verified'
                    ? `Your identity has been verified. Level: ${user.kycLevel}`
                    : user?.kycStatus === 'pending'
                    ? 'Your documents are being reviewed. This usually takes 1-2 business days.'
                    : 'Complete KYC verification to access all features including asset creation and trading.'}
                </p>

                {user?.kycStatus === 'verified' && (
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="p-3 bg-dark-700 rounded-lg">
                      <p className="text-xs text-dark-500">Verified At</p>
                      <p className="font-medium">
                        {new Date(user.kycVerifiedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="p-3 bg-dark-700 rounded-lg">
                      <p className="text-xs text-dark-500">Expires At</p>
                      <p className="font-medium">
                        {new Date(user.kycExpiresAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                )}

                {user?.kycStatus !== 'verified' && user?.kycStatus !== 'pending' && (
                  <button className="btn-primary">Start Verification</button>
                )}
              </div>

              <div className="bg-blue-500/20 border border-blue-500/50 rounded-xl p-4">
                <h4 className="font-semibold text-blue-400 mb-2">Why KYC?</h4>
                <ul className="text-sm text-dark-300 space-y-1">
                  <li>- Required to create and tokenize assets</li>
                  <li>- Enables trading of all asset types</li>
                  <li>- Higher transaction limits</li>
                  <li>- Access to exclusive investment opportunities</li>
                </ul>
              </div>
            </div>
          </motion.div>
        )}

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card mt-8"
        >
          <h2 className="text-xl font-semibold mb-6">Your Stats</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 bg-dark-800 rounded-xl text-center">
              <p className="text-2xl font-bold">{user?.stats?.assetsOwned || 0}</p>
              <p className="text-sm text-dark-400">Assets Owned</p>
            </div>
            <div className="p-4 bg-dark-800 rounded-xl text-center">
              <p className="text-2xl font-bold">{user?.stats?.tradesCompleted || 0}</p>
              <p className="text-sm text-dark-400">Trades</p>
            </div>
            <div className="p-4 bg-dark-800 rounded-xl text-center">
              <p className="text-2xl font-bold text-green-400">
                ${((user?.stats?.totalYieldEarned || 0) / 1e18).toFixed(2)}
              </p>
              <p className="text-sm text-dark-400">Yield Earned</p>
            </div>
            <div className="p-4 bg-dark-800 rounded-xl text-center">
              <p className="text-2xl font-bold">
                ${((user?.stats?.totalInvested || 0) / 1e18).toFixed(2)}
              </p>
              <p className="text-sm text-dark-400">Total Invested</p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
