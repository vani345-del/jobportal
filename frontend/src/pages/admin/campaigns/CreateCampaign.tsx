import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Users, Mail, Eye, Loader2, MapPin, X } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { campaignApi, type CreateCampaignDto, type Location } from '../../../services/campaignApi';

type Step = 1 | 2 | 3;

const CAMPAIGN_TYPES = [
  { value: 'newsletter', label: 'Newsletter', description: 'Regular updates and news' },
  { value: 'promotion', label: 'Promotion', description: 'Special offers and deals' },
  { value: 'welcome_email', label: 'Welcome Email', description: 'Onboarding new users' },
  { value: 're_engagement', label: 'Re-engagement', description: 'Win back inactive users' },
];

const TARGET_AUDIENCES = [
  { value: 'all_users', label: 'All Users', description: 'Send to everyone' },
  { value: 'active_subscribers', label: 'Active Subscribers', description: 'Users active in last 30 days' },
  { value: 'inactive_users', label: 'Inactive Users', description: 'Users inactive for 30+ days' },
];

export default function CreateCampaign() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState<CreateCampaignDto>({
    name: '',
    campaignType: 'newsletter',
    targetAudience: 'all_users',
    locationFilter: [],
    subject: '',
    bodyContent: '',
  });

  // Audience estimate
  const [audienceCount, setAudienceCount] = useState<number>(0);
  const [isLoadingAudience, setIsLoadingAudience] = useState(false);

  // Locations
  const [locations, setLocations] = useState<Location[]>([]);
  const [locationSearch, setLocationSearch] = useState('');
  const [isLoadingLocations, setIsLoadingLocations] = useState(false);

  // Load locations on mount
  useEffect(() => {
    loadLocations();
  }, []);

  // Update audience estimate when filters change
  useEffect(() => {
    updateAudienceEstimate();
  }, [formData.targetAudience, formData.locationFilter]);

  const loadLocations = async (search?: string) => {
    setIsLoadingLocations(true);
    try {
      const data = await campaignApi.getLocations(search);
      setLocations(data);
    } catch (err) {
      console.error('Failed to load locations:', err);
    } finally {
      setIsLoadingLocations(false);
    }
  };

  const updateAudienceEstimate = async () => {
    setIsLoadingAudience(true);
    try {
      const estimate = await campaignApi.getAudienceEstimate({
        targetAudience: formData.targetAudience,
        locations: formData.locationFilter,
      });
      setAudienceCount(estimate.totalCount);
    } catch (err) {
      console.error('Failed to get audience estimate:', err);
    } finally {
      setIsLoadingAudience(false);
    }
  };

  const handleLocationSearch = (value: string) => {
    setLocationSearch(value);
    loadLocations(value);
  };

  const addLocation = (location: string) => {
    if (!formData.locationFilter?.includes(location)) {
      setFormData({
        ...formData,
        locationFilter: [...(formData.locationFilter || []), location],
      });
    }
    setLocationSearch('');
  };

  const removeLocation = (location: string) => {
    setFormData({
      ...formData,
      locationFilter: formData.locationFilter?.filter(l => l !== location) || [],
    });
  };

  const validateStep = (step: Step): boolean => {
    switch (step) {
      case 1:
        return !!formData.name && !!formData.campaignType && !!formData.targetAudience;
      case 2:
        return !!formData.subject && !!formData.bodyContent;
      case 3:
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (validateStep(currentStep) && currentStep < 3) {
      setCurrentStep((currentStep + 1) as Step);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((currentStep - 1) as Step);
    }
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await campaignApi.create(formData);
      navigate('/admin/campaigns');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save campaign');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLaunch = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const campaign = await campaignApi.create(formData);
      await campaignApi.launch(campaign.id);
      navigate('/admin/campaigns');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to launch campaign');
    } finally {
      setIsLoading(false);
    }
  };

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center mb-8">
      {[1, 2, 3].map((step) => (
        <div key={step} className="flex items-center">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${
              step === currentStep
                ? 'bg-purple-600 text-white'
                : step < currentStep
                ? 'bg-green-500 text-white'
                : 'bg-gray-200 text-gray-500'
            }`}
          >
            {step < currentStep ? '✓' : step}
          </div>
          {step < 3 && (
            <div
              className={`w-20 h-1 mx-2 ${
                step < currentStep ? 'bg-green-500' : 'bg-gray-200'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );

  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Users className="h-5 w-5 text-purple-600" />
        <h2 className="text-xl font-semibold">Step 1: Define Audience</h2>
      </div>

      {/* Campaign Name */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Campaign Name *
        </label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Enter campaign name"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        />
      </div>

      {/* Campaign Type */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Campaign Type *
        </label>
        <div className="grid grid-cols-2 gap-4">
          {CAMPAIGN_TYPES.map((type) => (
            <div
              key={type.value}
              onClick={() => setFormData({ ...formData, campaignType: type.value as any })}
              className={`p-4 border rounded-lg cursor-pointer transition-all ${
                formData.campaignType === type.value
                  ? 'border-purple-600 bg-purple-50'
                  : 'border-gray-200 hover:border-purple-300'
              }`}
            >
              <div className="font-medium">{type.label}</div>
              <div className="text-sm text-gray-500">{type.description}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Target Audience */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Target Audience *
        </label>
        <div className="space-y-3">
          {TARGET_AUDIENCES.map((audience) => (
            <div
              key={audience.value}
              onClick={() => setFormData({ ...formData, targetAudience: audience.value as any })}
              className={`p-4 border rounded-lg cursor-pointer transition-all ${
                formData.targetAudience === audience.value
                  ? 'border-purple-600 bg-purple-50'
                  : 'border-gray-200 hover:border-purple-300'
              }`}
            >
              <div className="font-medium">{audience.label}</div>
              <div className="text-sm text-gray-500">{audience.description}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Location Filter */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          <MapPin className="inline h-4 w-4 mr-1" />
          Location Filter (Optional)
        </label>
        <div className="relative">
          <input
            type="text"
            value={locationSearch}
            onChange={(e) => handleLocationSearch(e.target.value)}
            placeholder="Search locations..."
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
          {locationSearch && locations.length > 0 && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
              {locations.map((loc) => (
                <div
                  key={loc.name}
                  onClick={() => addLocation(loc.name)}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer flex justify-between"
                >
                  <span>{loc.name}</span>
                  <span className="text-gray-400">{loc.count} users</span>
                </div>
              ))}
            </div>
          )}
        </div>
        {formData.locationFilter && formData.locationFilter.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {formData.locationFilter.map((loc) => (
              <span
                key={loc}
                className="inline-flex items-center px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm"
              >
                {loc}
                <X
                  className="h-4 w-4 ml-1 cursor-pointer hover:text-purple-900"
                  onClick={() => removeLocation(loc)}
                />
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Audience Estimate */}
      <div className="bg-purple-50 p-4 rounded-lg">
        <div className="text-sm text-purple-600 font-medium">Estimated Reach</div>
        <div className="text-3xl font-bold text-purple-700">
          {isLoadingAudience ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            (audienceCount || 0).toLocaleString()
          )}
        </div>
        <div className="text-sm text-purple-500">users will receive this campaign</div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Mail className="h-5 w-5 text-purple-600" />
        <h2 className="text-xl font-semibold">Step 2: Create Content</h2>
      </div>

      {/* Subject Line */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Email Subject *
        </label>
        <input
          type="text"
          value={formData.subject || ''}
          onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
          placeholder="Enter email subject line"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          maxLength={150}
        />
        <div className="text-sm text-gray-400 mt-1">
          {(formData.subject?.length || 0)}/150 characters
        </div>
      </div>

      {/* Email Body */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Email Content *
        </label>
        <textarea
          value={formData.bodyContent || ''}
          onChange={(e) => setFormData({ ...formData, bodyContent: e.target.value })}
          placeholder="Enter your email content here. You can use HTML for formatting."
          rows={12}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent font-mono text-sm"
        />
        <div className="text-sm text-gray-400 mt-1">
          Supports HTML formatting. Use {'{{firstName}}'} for personalization.
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Eye className="h-5 w-5 text-purple-600" />
        <h2 className="text-xl font-semibold">Step 3: Review & Launch</h2>
      </div>

      {/* Summary */}
      <div className="bg-white border border-gray-200 rounded-lg divide-y">
        <div className="p-4">
          <div className="text-sm text-gray-500">Campaign Name</div>
          <div className="font-medium">{formData.name}</div>
        </div>
        <div className="p-4">
          <div className="text-sm text-gray-500">Campaign Type</div>
          <div className="font-medium capitalize">{formData.campaignType?.replace('_', ' ')}</div>
        </div>
        <div className="p-4">
          <div className="text-sm text-gray-500">Target Audience</div>
          <div className="font-medium capitalize">{formData.targetAudience?.replace('_', ' ')}</div>
        </div>
        {formData.locationFilter && formData.locationFilter.length > 0 && (
          <div className="p-4">
            <div className="text-sm text-gray-500">Location Filter</div>
            <div className="font-medium">{formData.locationFilter.join(', ')}</div>
          </div>
        )}
        <div className="p-4">
          <div className="text-sm text-gray-500">Subject Line</div>
          <div className="font-medium">{formData.subject}</div>
        </div>
        <div className="p-4">
          <div className="text-sm text-gray-500">Estimated Reach</div>
          <div className="font-medium text-purple-600">{(audienceCount || 0).toLocaleString()} users</div>
        </div>
      </div>

      {/* Email Preview */}
      <div>
        <div className="text-sm font-medium text-gray-700 mb-2">Email Preview</div>
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
          <div className="bg-white rounded border p-4">
            <div className="border-b pb-2 mb-4">
              <div className="text-sm text-gray-500">Subject: {formData.subject}</div>
            </div>
            <div 
              className="prose prose-sm max-w-none"
              dangerouslySetInnerHTML={{ __html: formData.bodyContent || '' }}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg">
          {error}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
      <DashboardNavbar />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/admin/campaigns')}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Campaigns
          </button>
          <h1 className="text-3xl font-bold text-gray-900">Create New Campaign</h1>
        </div>

        {/* Step Indicator */}
        {renderStepIndicator()}

        {/* Form Content */}
        <div className="bg-white shadow rounded-lg p-6">
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8 pt-6 border-t">
            <button
              onClick={handleBack}
              disabled={currentStep === 1}
              className={`flex items-center px-4 py-2 rounded-lg ${
                currentStep === 1
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </button>

            <div className="flex gap-3">
              {currentStep === 3 && (
                <button
                  onClick={handleSaveDraft}
                  disabled={isSaving}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Save as Draft'
                  )}
                </button>
              )}

              {currentStep < 3 ? (
                <button
                  onClick={handleNext}
                  disabled={!validateStep(currentStep)}
                  className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                  <ArrowRight className="h-4 w-4 ml-2" />
                </button>
              ) : (
                <button
                  onClick={handleLaunch}
                  disabled={isLoading}
                  className="flex items-center px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  Launch Campaign
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
