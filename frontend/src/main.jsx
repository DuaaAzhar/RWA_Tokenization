import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App'
import { WalletProvider } from './context/WalletContext'
import { ThemeProvider } from './context/ThemeContext'
import ErrorBoundary from './components/common/ErrorBoundary'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <WalletProvider>
            <App />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                className: '',
                style: {
                  borderRadius: '12px',
                  padding: '16px',
                },
                success: {
                  className: 'dark:bg-dark-800 dark:text-white bg-white text-gray-900 border dark:border-dark-700 border-gray-200',
                  iconTheme: { primary: '#10b981', secondary: '#fff' },
                },
                error: {
                  className: 'dark:bg-dark-800 dark:text-white bg-white text-gray-900 border dark:border-dark-700 border-gray-200',
                  iconTheme: { primary: '#ef4444', secondary: '#fff' },
                },
                loading: {
                  className: 'dark:bg-dark-800 dark:text-white bg-white text-gray-900 border dark:border-dark-700 border-gray-200',
                },
              }}
            />
          </WalletProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
