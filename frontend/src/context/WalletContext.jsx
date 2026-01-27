import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { ethers } from 'ethers';
import toast from 'react-hot-toast';
import api from '../services/api';

const WalletContext = createContext();

export function WalletProvider({ children }) {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [isConnecting, setIsConnecting] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Use ref to prevent multiple simultaneous connections (avoids stale closure issues)
  const isConnectingRef = useRef(false);
  const isMounted = useRef(true);

  const SUPPORTED_CHAINS = {
    1: 'Ethereum Mainnet',
    11155111: 'Sepolia Testnet',
    31337: 'Localhost'
  };

  // Check if MetaMask is installed and ready
  const isMetaMaskReady = useCallback(() => {
    return typeof window !== 'undefined' &&
           typeof window.ethereum !== 'undefined' &&
           window.ethereum.isMetaMask;
  }, []);

  // Authenticate with backend
  const authenticateWallet = useCallback(async (address, walletSigner) => {
    try {
      // Get nonce from backend
      const { data: nonceData } = await api.get(`/auth/nonce/${address}`);

      // Sign message
      const signature = await walletSigner.signMessage(nonceData.message);

      // Login
      const { data: loginData } = await api.post('/auth/login', {
        walletAddress: address,
        signature,
        message: nonceData.message
      });

      if (isMounted.current) {
        localStorage.setItem('token', loginData.token);
        setToken(loginData.token);
        setUser(loginData.user);
        setIsAuthenticated(true);
        api.defaults.headers.common['Authorization'] = `Bearer ${loginData.token}`;
      }

      return true;
    } catch (error) {
      console.error('Authentication error:', error);
      // Don't throw - allow connection even if auth fails
      return false;
    }
  }, []);

  const connectWallet = useCallback(async (silent = false) => {
    // Check if already connecting using ref (not state)
    if (isConnectingRef.current) {
      console.log('Connection already in progress');
      return;
    }

    if (!isMetaMaskReady()) {
      if (!silent) {
        toast.error('Please install MetaMask to use this app');
      }
      return;
    }

    isConnectingRef.current = true;
    setIsConnecting(true);

    try {
      // Small delay to ensure MetaMask extension is ready
      await new Promise(resolve => setTimeout(resolve, 50));

      const browserProvider = new ethers.BrowserProvider(window.ethereum);

      let accounts;
      if (silent) {
        // For silent reconnection, check if already connected without prompting
        accounts = await browserProvider.send('eth_accounts', []);
        if (accounts.length === 0) {
          // No accounts connected, exit silently
          return;
        }
      } else {
        // Request account access - this will prompt MetaMask popup
        accounts = await browserProvider.send('eth_requestAccounts', []);
      }

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts returned from MetaMask');
      }

      const network = await browserProvider.getNetwork();
      const walletSigner = await browserProvider.getSigner();

      if (isMounted.current) {
        setProvider(browserProvider);
        setSigner(walletSigner);
        setAccount(accounts[0]);
        setChainId(Number(network.chainId));

        // Authenticate with backend
        await authenticateWallet(accounts[0], walletSigner);

        if (!silent) {
          toast.success('Wallet connected!');
        }
      }
    } catch (error) {
      console.error('Connection error:', error);

      // Handle specific error cases
      if (error.code === 4001) {
        // User rejected the connection
        if (!silent) toast.error('Connection rejected by user');
      } else if (error.code === -32002) {
        // Request already pending
        if (!silent) toast.error('Please check MetaMask - a connection request is pending');
      } else {
        if (!silent) toast.error(error.message || 'Failed to connect wallet');
      }
    } finally {
      isConnectingRef.current = false;
      if (isMounted.current) {
        setIsConnecting(false);
      }
    }
  }, [isMetaMaskReady, authenticateWallet]);

  const disconnectWallet = useCallback(() => {
    setAccount(null);
    setProvider(null);
    setSigner(null);
    setChainId(null);
    setUser(null);
    setToken(null);
    setIsAuthenticated(false);
    localStorage.removeItem('token');
    delete api.defaults.headers.common['Authorization'];
    toast.success('Wallet disconnected');
  }, []);

  const switchNetwork = useCallback(async (targetChainId) => {
    if (!window.ethereum) return;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${targetChainId.toString(16)}` }],
      });
    } catch (error) {
      console.error('Network switch error:', error);
      toast.error('Failed to switch network');
    }
  }, []);

  // Listen for account and chain changes
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else if (accounts[0] !== account) {
        // Account changed, reconnect silently
        setAccount(accounts[0]);
        connectWallet(true);
      }
    };

    const handleChainChanged = (newChainId) => {
      setChainId(parseInt(newChainId, 16));
      // Reload page on chain change to reset all contract instances
      window.location.reload();
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    return () => {
      window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum.removeListener('chainChanged', handleChainChanged);
    };
  }, [account, disconnectWallet, connectWallet]);

  // Auto-connect on mount if we have a token (silent mode)
  useEffect(() => {
    isMounted.current = true;

    const autoConnect = async () => {
      if (token && window.ethereum) {
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        // Wait a bit for MetaMask to initialize
        await new Promise(resolve => setTimeout(resolve, 200));
        connectWallet(true);
      }
    };

    autoConnect();

    return () => {
      isMounted.current = false;
    };
  }, []); // Empty deps - only run on mount

  // Fetch user profile when token changes
  useEffect(() => {
    const fetchProfile = async () => {
      if (token && !user) {
        try {
          const { data } = await api.get('/auth/profile');
          if (isMounted.current) {
            setUser(data.user);
            setIsAuthenticated(true);
          }
        } catch (error) {
          console.error('Profile fetch error:', error);
          localStorage.removeItem('token');
          if (isMounted.current) {
            setToken(null);
          }
        }
      }
    };

    fetchProfile();
  }, [token, user]);

  const formatAddress = (address) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const isSupported = chainId && SUPPORTED_CHAINS[chainId];

  const value = {
    account,
    provider,
    signer,
    chainId,
    user,
    token,
    isConnecting,
    isAuthenticated,
    isSupported,
    supportedChains: SUPPORTED_CHAINS,
    connectWallet,
    disconnectWallet,
    switchNetwork,
    formatAddress,
    setUser
  };

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}
