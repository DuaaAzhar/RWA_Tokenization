import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bars3Icon,
  XMarkIcon,
  WalletIcon,
  UserCircleIcon,
  ChartBarIcon,
  CubeIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  SunIcon,
  MoonIcon,
} from '@heroicons/react/24/outline';
import { useWallet } from '../../context/WalletContext';
import { useTheme } from '../../context/ThemeContext';

const navigation = [
  { name: 'Marketplace', href: '/marketplace', icon: CubeIcon },
  { name: 'Staking', href: '/staking', icon: BanknotesIcon },
  { name: 'Governance', href: '/governance', icon: BuildingLibraryIcon },
];

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <motion.button
      onClick={toggleTheme}
      className="relative p-2 rounded-xl transition-colors duration-200
                 dark:bg-dark-800 dark:hover:bg-dark-700 dark:border-dark-700
                 bg-gray-100 hover:bg-gray-200 border-gray-200
                 border"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {theme === 'dark' ? (
          <motion.div
            key="moon"
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: 90, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <MoonIcon className="w-5 h-5 text-primary-400" />
          </motion.div>
        ) : (
          <motion.div
            key="sun"
            initial={{ rotate: 90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: -90, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <SunIcon className="w-5 h-5 text-yellow-500" />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { account, isConnecting, connectWallet, disconnectWallet, formatAddress } = useWallet();

  return (
    <nav className="sticky top-0 z-50 backdrop-blur-xl border-b transition-colors duration-300
                    dark:bg-dark-950/80 dark:border-dark-800
                    bg-white/80 border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <motion.div
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center shadow-lg"
              whileHover={{ scale: 1.1, rotate: 5 }}
              whileTap={{ scale: 0.95 }}
            >
              <CubeIcon className="w-6 h-6 text-white" />
            </motion.div>
            <span className="font-display font-bold text-xl gradient-text">RWA Hub</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                className={({ isActive }) =>
                  `flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-200 ${
                    isActive
                      ? 'bg-primary-500/20 text-primary-500 dark:text-primary-400'
                      : 'dark:text-dark-400 text-gray-600 dark:hover:text-white hover:text-gray-900 dark:hover:bg-dark-800 hover:bg-gray-100'
                  }`
                }
              >
                <item.icon className="w-5 h-5" />
                <span className="font-medium">{item.name}</span>
              </NavLink>
            ))}
          </div>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center space-x-3">
            <ThemeToggle />

            {account ? (
              <>
                <Link to="/create" className="btn-primary text-sm py-2">
                  + Create Asset
                </Link>

                <Menu as="div" className="relative">
                  <Menu.Button className="flex items-center space-x-3 px-4 py-2 rounded-xl border transition-colors
                                         dark:bg-dark-800 dark:border-dark-700 dark:hover:border-dark-600
                                         bg-white border-gray-200 hover:border-gray-300 shadow-sm">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
                      <UserCircleIcon className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-sm font-medium dark:text-white text-gray-900">{formatAddress(account)}</span>
                  </Menu.Button>

                  <Transition
                    as={Fragment}
                    enter="transition ease-out duration-100"
                    enterFrom="transform opacity-0 scale-95"
                    enterTo="transform opacity-100 scale-100"
                    leave="transition ease-in duration-75"
                    leaveFrom="transform opacity-100 scale-100"
                    leaveTo="transform opacity-0 scale-95"
                  >
                    <Menu.Items className="absolute right-0 mt-2 w-56 rounded-xl border shadow-xl overflow-hidden
                                          dark:bg-dark-800 dark:border-dark-700
                                          bg-white border-gray-200">
                      <div className="p-2">
                        <Menu.Item>
                          {({ active }) => (
                            <Link
                              to="/portfolio"
                              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                                active ? 'dark:bg-dark-700 bg-gray-100' : ''
                              }`}
                            >
                              <ChartBarIcon className="w-5 h-5 dark:text-dark-400 text-gray-500" />
                              <span className="dark:text-white text-gray-900">Portfolio</span>
                            </Link>
                          )}
                        </Menu.Item>
                        <Menu.Item>
                          {({ active }) => (
                            <Link
                              to="/profile"
                              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                                active ? 'dark:bg-dark-700 bg-gray-100' : ''
                              }`}
                            >
                              <UserCircleIcon className="w-5 h-5 dark:text-dark-400 text-gray-500" />
                              <span className="dark:text-white text-gray-900">Profile</span>
                            </Link>
                          )}
                        </Menu.Item>
                        <hr className="my-2 dark:border-dark-700 border-gray-200" />
                        <Menu.Item>
                          {({ active }) => (
                            <button
                              onClick={disconnectWallet}
                              className={`flex items-center space-x-3 px-4 py-3 rounded-lg w-full text-red-500 transition-colors ${
                                active ? 'dark:bg-dark-700 bg-gray-100' : ''
                              }`}
                            >
                              <WalletIcon className="w-5 h-5" />
                              <span>Disconnect</span>
                            </button>
                          )}
                        </Menu.Item>
                      </div>
                    </Menu.Items>
                  </Transition>
                </Menu>
              </>
            ) : (
              <motion.button
                onClick={connectWallet}
                disabled={isConnecting}
                className="btn-primary flex items-center space-x-2"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <WalletIcon className="w-5 h-5" />
                <span>{isConnecting ? 'Connecting...' : 'Connect Wallet'}</span>
              </motion.button>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center space-x-2 md:hidden">
            <ThemeToggle />
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg transition-colors
                         dark:bg-dark-800 dark:text-dark-400 dark:hover:text-white
                         bg-gray-100 text-gray-600 hover:text-gray-900"
            >
              {mobileMenuOpen ? (
                <XMarkIcon className="w-6 h-6" />
              ) : (
                <Bars3Icon className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden border-b overflow-hidden
                       dark:bg-dark-900 dark:border-dark-800
                       bg-gray-50 border-gray-200"
          >
            <div className="px-4 py-4 space-y-2">
              {navigation.map((item, index) => (
                <motion.div
                  key={item.name}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <NavLink
                    to={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors ${
                        isActive
                          ? 'bg-primary-500/20 text-primary-500 dark:text-primary-400'
                          : 'dark:text-dark-400 text-gray-600 dark:hover:bg-dark-800 hover:bg-gray-100'
                      }`
                    }
                  >
                    <item.icon className="w-5 h-5" />
                    <span>{item.name}</span>
                  </NavLink>
                </motion.div>
              ))}

              {account ? (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: navigation.length * 0.05 }}
                  className="space-y-2 pt-2"
                >
                  <Link
                    to="/portfolio"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors
                               dark:text-dark-400 text-gray-600 dark:hover:bg-dark-800 hover:bg-gray-100"
                  >
                    <ChartBarIcon className="w-5 h-5" />
                    <span>Portfolio</span>
                  </Link>
                  <Link
                    to="/create"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-primary w-full text-center mt-4"
                  >
                    + Create Asset
                  </Link>
                  <button
                    onClick={() => {
                      disconnectWallet();
                      setMobileMenuOpen(false);
                    }}
                    className="btn-secondary w-full mt-2"
                  >
                    Disconnect
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: navigation.length * 0.05 }}
                >
                  <button
                    onClick={() => {
                      connectWallet();
                      setMobileMenuOpen(false);
                    }}
                    className="btn-primary w-full mt-4"
                  >
                    Connect Wallet
                  </button>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
