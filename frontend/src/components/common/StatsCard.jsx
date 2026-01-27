import { motion } from 'framer-motion';

export default function StatsCard({ title, value, icon: Icon, change, index = 0, gradient = 'from-primary-500 to-accent-500' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
      className="card"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="dark:text-dark-400 text-gray-500 text-sm mb-1">{title}</p>
          <p className="text-2xl font-bold dark:text-white text-gray-900">{value}</p>
          {change && (
            <p className={`text-sm mt-1 ${change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {change >= 0 ? '+' : ''}{change}%
            </p>
          )}
        </div>
        {Icon && (
          <div className={`p-3 rounded-xl bg-gradient-to-br ${gradient}`}>
            <Icon className="w-6 h-6 text-white" />
          </div>
        )}
      </div>
    </motion.div>
  );
}
