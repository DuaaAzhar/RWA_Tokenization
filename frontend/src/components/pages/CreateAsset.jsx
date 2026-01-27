import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  PhotoIcon,
  DocumentIcon,
  MapPinIcon,
  CurrencyDollarIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline';
import { useWallet } from '../../context/WalletContext';
import { assetAPI } from '../../services/api';
import { getFactoryContract, parseEther } from '../../services/contracts';

const assetTypes = [
  { value: 0, label: 'Real Estate', description: 'Properties, land, buildings' },
  { value: 1, label: 'Commodity', description: 'Gold, silver, oil, etc.' },
  { value: 2, label: 'Bond', description: 'Government or corporate bonds' },
  { value: 3, label: 'Private Credit', description: 'Loans, receivables' },
  { value: 4, label: 'Equity', description: 'Company shares, revenue shares' },
  { value: 5, label: 'Other', description: 'Art, collectibles, etc.' },
];

const assetTypeLabels = ['RealEstate', 'Commodity', 'Bond', 'PrivateCredit', 'Equity', 'Other'];

export default function CreateAsset() {
  const navigate = useNavigate();
  const { account, signer, connectWallet, isConnecting } = useWallet();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    symbol: '',
    assetType: 0,
    totalValue: '',
    initialSupply: '',
    description: '',
    shortDescription: '',
    yieldRate: '',
    documentURI: '',
    images: [],
    location: {
      address: '',
      city: '',
      state: '',
      country: '',
    },
    details: {},
  });

  const updateForm = (field, value) => {
    setFormData({ ...formData, [field]: value });
  };

  const updateLocation = (field, value) => {
    setFormData({
      ...formData,
      location: { ...formData.location, [field]: value },
    });
  };

  const handleSubmit = async () => {
    if (!account || !signer) {
      toast.error('Please connect your wallet');
      return;
    }

    if (!formData.name || !formData.symbol || !formData.totalValue || !formData.initialSupply) {
      toast.error('Please fill in all required fields');
      return;
    }

    setLoading(true);

    try {
      // Create asset on-chain
      const factory = getFactoryContract(signer);
      if (!factory) {
        throw new Error('Factory contract not configured');
      }

      const creationFee = await factory.creationFee();

      const tx = await factory.createAsset(
        formData.name,
        formData.symbol,
        formData.assetType,
        parseEther(formData.totalValue),
        parseEther(formData.initialSupply),
        formData.documentURI || '',
        formData.yieldRate ? parseInt(formData.yieldRate) * 100 : 0, // Convert to basis points
        { value: creationFee }
      );

      toast.loading('Creating asset on blockchain...');
      const receipt = await tx.wait();
      toast.dismiss();

      // Get the created token address from events
      const event = receipt.logs.find(log => {
        try {
          return factory.interface.parseLog(log)?.name === 'AssetCreated';
        } catch {
          return false;
        }
      });

      if (event) {
        const parsed = factory.interface.parseLog(event);
        const tokenAddress = parsed.args[1];
        const assetId = Number(parsed.args[0]);

        // Record in backend
        await assetAPI.create({
          tokenAddress,
          assetId,
          name: formData.name,
          symbol: formData.symbol,
          assetType: assetTypeLabels[formData.assetType],
          totalValue: parseEther(formData.totalValue).toString(),
          initialSupply: parseEther(formData.initialSupply).toString(),
          description: formData.description,
          shortDescription: formData.shortDescription,
          documentURI: formData.documentURI,
          yieldRate: formData.yieldRate ? parseInt(formData.yieldRate) * 100 : 0,
          location: formData.location,
          details: formData.details,
          txHash: receipt.hash,
        });

        toast.success('Asset created successfully!');
        navigate(`/asset/${tokenAddress}`);
      }
    } catch (error) {
      toast.dismiss();
      console.error('Create asset error:', error);
      toast.error(error.message || 'Failed to create asset');
    } finally {
      setLoading(false);
    }
  };

  if (!account) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Connect Wallet</h2>
          <p className="text-dark-400 mb-6">Please connect your wallet to create an asset</p>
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
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <h1 className="text-3xl font-display font-bold mb-2">Create New Asset</h1>
          <p className="text-dark-400">Tokenize your real-world asset on the blockchain</p>
        </motion.div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${
                  step >= s
                    ? 'bg-primary-500 text-white'
                    : 'bg-dark-800 text-dark-500'
                }`}
              >
                {s}
              </div>
              {s < 3 && (
                <div
                  className={`w-20 h-1 ${
                    step > s ? 'bg-primary-500' : 'bg-dark-800'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step 1: Basic Info */}
        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="card"
          >
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
              <CurrencyDollarIcon className="w-6 h-6 text-primary-400" />
              Basic Information
            </h2>

            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Asset Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => updateForm('name', e.target.value)}
                    placeholder="e.g., Manhattan Luxury Apartment"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Token Symbol *</label>
                  <input
                    type="text"
                    value={formData.symbol}
                    onChange={(e) => updateForm('symbol', e.target.value.toUpperCase())}
                    placeholder="e.g., MLUX"
                    maxLength={10}
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label className="label">Asset Type *</label>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {assetTypes.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => updateForm('assetType', type.value)}
                      className={`p-4 rounded-xl text-left transition-all ${
                        formData.assetType === type.value
                          ? 'bg-primary-500/20 border-2 border-primary-500'
                          : 'bg-dark-800 border-2 border-transparent hover:border-dark-700'
                      }`}
                    >
                      <p className="font-medium">{type.label}</p>
                      <p className="text-sm text-dark-400">{type.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Total Value (USD) *</label>
                  <input
                    type="number"
                    value={formData.totalValue}
                    onChange={(e) => updateForm('totalValue', e.target.value)}
                    placeholder="1000000"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Initial Token Supply *</label>
                  <input
                    type="number"
                    value={formData.initialSupply}
                    onChange={(e) => updateForm('initialSupply', e.target.value)}
                    placeholder="1000"
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label className="label">Expected Annual Yield (%)</label>
                <input
                  type="number"
                  value={formData.yieldRate}
                  onChange={(e) => updateForm('yieldRate', e.target.value)}
                  placeholder="5"
                  min="0"
                  max="100"
                  className="input"
                />
                <p className="text-sm text-dark-500 mt-1">Leave empty if no yield distribution</p>
              </div>

              <button
                onClick={() => setStep(2)}
                disabled={!formData.name || !formData.symbol || !formData.totalValue || !formData.initialSupply}
                className="btn-primary w-full"
              >
                Continue
              </button>
            </div>
          </motion.div>
        )}

        {/* Step 2: Details */}
        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="card"
          >
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
              <DocumentIcon className="w-6 h-6 text-primary-400" />
              Asset Details
            </h2>

            <div className="space-y-6">
              <div>
                <label className="label">Short Description</label>
                <input
                  type="text"
                  value={formData.shortDescription}
                  onChange={(e) => updateForm('shortDescription', e.target.value)}
                  placeholder="Brief description (max 200 characters)"
                  maxLength={200}
                  className="input"
                />
              </div>

              <div>
                <label className="label">Full Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => updateForm('description', e.target.value)}
                  placeholder="Detailed description of your asset..."
                  rows={6}
                  className="input"
                />
              </div>

              <div>
                <label className="label">Document URI (IPFS)</label>
                <input
                  type="text"
                  value={formData.documentURI}
                  onChange={(e) => updateForm('documentURI', e.target.value)}
                  placeholder="ipfs://..."
                  className="input"
                />
                <p className="text-sm text-dark-500 mt-1">Link to legal documents, appraisals, etc.</p>
              </div>

              <div className="flex gap-4">
                <button onClick={() => setStep(1)} className="btn-secondary flex-1">
                  Back
                </button>
                <button onClick={() => setStep(3)} className="btn-primary flex-1">
                  Continue
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 3: Location & Review */}
        {step === 3 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="card"
          >
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
              <MapPinIcon className="w-6 h-6 text-primary-400" />
              Location & Review
            </h2>

            <div className="space-y-6">
              {formData.assetType === 0 && (
                <div className="space-y-4">
                  <h3 className="font-medium">Property Location</h3>
                  <div>
                    <label className="label">Address</label>
                    <input
                      type="text"
                      value={formData.location.address}
                      onChange={(e) => updateLocation('address', e.target.value)}
                      placeholder="123 Main Street"
                      className="input"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label">City</label>
                      <input
                        type="text"
                        value={formData.location.city}
                        onChange={(e) => updateLocation('city', e.target.value)}
                        placeholder="New York"
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">State/Province</label>
                      <input
                        type="text"
                        value={formData.location.state}
                        onChange={(e) => updateLocation('state', e.target.value)}
                        placeholder="NY"
                        className="input"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label">Country</label>
                    <input
                      type="text"
                      value={formData.location.country}
                      onChange={(e) => updateLocation('country', e.target.value)}
                      placeholder="United States"
                      className="input"
                    />
                  </div>
                </div>
              )}

              {/* Review Summary */}
              <div className="bg-dark-800 rounded-xl p-6">
                <h3 className="font-semibold mb-4">Review Your Asset</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-dark-400">Name</span>
                    <span>{formData.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-400">Symbol</span>
                    <span>{formData.symbol}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-400">Type</span>
                    <span>{assetTypes[formData.assetType].label}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-400">Total Value</span>
                    <span>${parseFloat(formData.totalValue || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-400">Token Supply</span>
                    <span>{parseFloat(formData.initialSupply || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-400">Price per Token</span>
                    <span>
                      ${formData.totalValue && formData.initialSupply
                        ? (parseFloat(formData.totalValue) / parseFloat(formData.initialSupply)).toFixed(2)
                        : '0'}
                    </span>
                  </div>
                  {formData.yieldRate && (
                    <div className="flex justify-between">
                      <span className="text-dark-400">Expected Yield</span>
                      <span className="text-green-400">{formData.yieldRate}% APY</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-4">
                <button onClick={() => setStep(2)} className="btn-secondary flex-1">
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="btn-primary flex-1"
                >
                  {loading ? 'Creating...' : 'Create Asset'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
