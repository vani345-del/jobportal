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
    cities: [],
    states: [],
    countries: [],
    subject: '',
    bodyContent: '',
  });

  // Audience estimate
  const [audienceCount, setAudienceCount] = useState<number>(0);
  const [isLoadingAudience, setIsLoadingAudience] = useState(false);

  // Per-field location lookups for the autocomplete dropdowns. Each field
  // maintains its own `search`, `suggestions`, and `loading` flag so
  // typing into one input doesn't fight the others.
  type FieldKey = 'cities' | 'states' | 'countries';
  type ApiField = 'city' | 'state' | 'country';
  const FIELD_TO_API: Record<FieldKey, ApiField> = {
    cities: 'city',
    states: 'state',
    countries: 'country',
  };
  const FIELD_LABEL: Record<FieldKey, string> = {
    cities: 'City',
    states: 'State',
    countries: 'Country',
  };

  const [search, setSearch] = useState<Record<FieldKey, string>>({
    cities: '',
    states: '',
    countries: '',
  });
  const [suggestions, setSuggestions] = useState<Record<FieldKey, Location[]>>({
    cities: [],
    states: [],
    countries: [],
  });
  const [openDropdown, setOpenDropdown] = useState<FieldKey | null>(null);

  // Update audience estimate when filters change. We re-run on every
  // change to cities/states/countries chip lists so the admin sees a
  // live count.
  useEffect(() => {
    updateAudienceEstimate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    formData.targetAudience,
    formData.cities?.join('|'),
    formData.states?.join('|'),
    formData.countries?.join('|'),
  ]);

  // Debounced suggestion fetch per field. Each keystroke schedules a
  // network call after 250ms; if the admin types again before that, the
  // pending call is cancelled. This keeps the dropdown responsive
  // without hammering /admin/campaigns/locations.
  useEffect(() => {
    const handles: Record<FieldKey, ReturnType<typeof setTimeout> | null> = {
      cities: null,
      states: null,
      countries: null,
    };
    (Object.keys(FIELD_TO_API) as FieldKey[]).forEach((field) => {
      const term = search[field];
      handles[field] = setTimeout(async () => {
        try {
          const data = await campaignApi.getLocationField(
            FIELD_TO_API[field],
            term || undefined,
          );
          setSuggestions((prev) => ({ ...prev, [field]: data }));
        } catch (err) {
          console.error(`Failed to load ${field}:`, err);
        }
      }, 250);
    });
    return () => {
      Object.values(handles).forEach((h) => h && clearTimeout(h));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.cities, search.states, search.countries]);

  const updateAudienceEstimate = async () => {
    setIsLoadingAudience(true);
    try {
      const estimate = await campaignApi.getAudienceEstimate({
        targetAudience: formData.targetAudience,
        cities: formData.cities,
        states: formData.states,
        countries: formData.countries,
      });
      setAudienceCount(estimate.totalCount ?? estimate.estimatedReach ?? 0);
    } catch (err) {
      console.error('Failed to get audience estimate:', err);
    } finally {
      setIsLoadingAudience(false);
    }
  };

  const addValue = (field: FieldKey, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const current = (formData[field] as string[] | undefined) ?? [];
    if (current.some((v) => v.toLowerCase() === trimmed.toLowerCase())) {
      // Already added — just close dropdown without duplicate.
      setSearch((prev) => ({ ...prev, [field]: '' }));
      setOpenDropdown(null);
      return;
    }
    setFormData({ ...formData, [field]: [...current, trimmed] });
    setSearch((prev) => ({ ...prev, [field]: '' }));
    setOpenDropdown(null);
  };

  const removeValue = (field: FieldKey, value: string) => {
    const current = (formData[field] as string[] | undefined) ?? [];
    setFormData({
      ...formData,
      [field]: current.filter((v) => v !== value),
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
        <p className="text-xs text-gray-500 mb-3">
          Pick one or more cities, states, or countries. Filters within the
          same field combine with OR; across fields they combine with AND.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['cities', 'states', 'countries'] as FieldKey[]).map((field) => {
            const selected = (formData[field] as string[] | undefined) ?? [];
            const isOpen = openDropdown === field;
            const list = suggestions[field] ?? [];
            return (
              <div key={field} className="relative">
                <div className="text-xs font-medium text-gray-600 mb-1">
                  {FIELD_LABEL[field]}
                </div>
                <input
                  type="text"
                  value={search[field]}
                  onChange={(e) =>
                    setSearch((prev) => ({
                      ...prev,
                      [field]: e.target.value,
                    }))
                  }
                  onFocus={() => setOpenDropdown(field)}
                  onBlur={() =>
                    // Delay so a click on the dropdown can register
                    // before we close it.
                    setTimeout(
                      () => setOpenDropdown((cur) => (cur === field ? null : cur)),
                      150,
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && search[field].trim()) {
                      e.preventDefault();
                      addValue(field, search[field]);
                    }
                  }}
                  placeholder={`Search ${FIELD_LABEL[field].toLowerCase()}…`}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                />
                {isOpen && list.length > 0 && (
                  <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto">
                    {list.slice(0, 50).map((loc) => (
                      <div
                        key={loc.location}
                        onMouseDown={(e) => {
                          // onMouseDown so it fires before blur closes us.
                          e.preventDefault();
                          addValue(field, loc.location);
                        }}
                        className="px-3 py-2 hover:bg-purple-50 cursor-pointer flex justify-between text-sm"
                      >
                        <span className="text-gray-800">{loc.location}</span>
                        <span className="text-gray-400 text-xs">
                          {loc.userCount} users
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {selected.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {selected.map((v) => (
                      <span
                        key={v}
                        className="inline-flex items-center px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full text-xs"
                      >
                        {v}
                        <X
                          className="h-3 w-3 ml-1 cursor-pointer hover:text-purple-900"
                          onClick={() => removeValue(field, v)}
                        />
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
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
        {(() => {
          const cities = formData.cities ?? [];
          const states = formData.states ?? [];
          const countries = formData.countries ?? [];
          const hasAny = cities.length + states.length + countries.length > 0;
          if (!hasAny) return null;
          return (
            <div className="p-4">
              <div className="text-sm text-gray-500">Location Filter</div>
              <div className="font-medium space-y-1">
                {cities.length > 0 && (
                  <div>
                    <span className="text-xs text-gray-500 mr-1">Cities:</span>
                    {cities.join(', ')}
                  </div>
                )}
                {states.length > 0 && (
                  <div>
                    <span className="text-xs text-gray-500 mr-1">States:</span>
                    {states.join(', ')}
                  </div>
                )}
                {countries.length > 0 && (
                  <div>
                    <span className="text-xs text-gray-500 mr-1">Countries:</span>
                    {countries.join(', ')}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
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
