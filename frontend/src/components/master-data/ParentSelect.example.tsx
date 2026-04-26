/**
 * ParentSelect Component Usage Example
 * 
 * This file demonstrates how to use the ParentSelect component
 * in different scenarios.
 */

import React, { useState } from 'react';
import { ParentSelect } from './ParentSelect';

/**
 * Example 1: Basic usage with degrees
 */
export const DegreeSelectExample: React.FC = () => {
  const [selectedDegree, setSelectedDegree] = useState<number | undefined>(undefined);

  return (
    <div className="p-4 max-w-md">
      <ParentSelect
        parentTable="degrees"
        value={selectedDegree}
        onChange={setSelectedDegree}
        label="Select Degree"
      />
      {selectedDegree && (
        <p className="mt-2 text-sm text-gray-600">
          Selected degree ID: {selectedDegree}
        </p>
      )}
    </div>
  );
};

/**
 * Example 2: Required field with validation
 */
export const RequiredDegreeSelectExample: React.FC = () => {
  const [selectedDegree, setSelectedDegree] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);

  const handleSubmit = () => {
    if (!selectedDegree) {
      setError('Please select a degree');
    } else {
      setError(undefined);
      console.log('Form submitted with degree:', selectedDegree);
    }
  };

  return (
    <div className="p-4 max-w-md">
      <ParentSelect
        parentTable="degrees"
        value={selectedDegree}
        onChange={(value) => {
          setSelectedDegree(value);
          setError(undefined);
        }}
        label="Degree"
        required
        error={error}
      />
      <button
        onClick={handleSubmit}
        className="mt-4 px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857]"
      >
        Submit
      </button>
    </div>
  );
};

/**
 * Example 3: Industry selection
 */
export const IndustrySelectExample: React.FC = () => {
  const [selectedIndustry, setSelectedIndustry] = useState<number | undefined>(undefined);

  return (
    <div className="p-4 max-w-md">
      <ParentSelect
        parentTable="industries"
        value={selectedIndustry}
        onChange={setSelectedIndustry}
        label="Select Industry"
      />
      {selectedIndustry && (
        <p className="mt-2 text-sm text-gray-600">
          Selected industry ID: {selectedIndustry}
        </p>
      )}
    </div>
  );
};

/**
 * Example 4: Form with both degree and industry
 */
export const FieldOfStudyFormExample: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    degree_id: undefined as number | undefined,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!formData.name) {
      newErrors.name = 'Name is required';
    }
    if (!formData.degree_id) {
      newErrors.degree_id = 'Degree is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
    } else {
      console.log('Form submitted:', formData);
      setErrors({});
    }
  };

  return (
    <div className="p-4 max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Field of Study Name
            <span className="text-red-500 ml-1">*</span>
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => {
              setFormData({ ...formData, name: e.target.value });
              setErrors({ ...errors, name: '' });
            }}
            className="w-full border border-gray-300 rounded-lg py-2.5 px-3 text-sm"
            placeholder="e.g., Computer Science"
          />
          {errors.name && (
            <p className="mt-1 text-sm text-red-600">{errors.name}</p>
          )}
        </div>

        <ParentSelect
          parentTable="degrees"
          value={formData.degree_id}
          onChange={(value) => {
            setFormData({ ...formData, degree_id: value });
            setErrors({ ...errors, degree_id: '' });
          }}
          label="Degree"
          required
          error={errors.degree_id}
        />

        <button
          type="submit"
          className="w-full px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] font-medium"
        >
          Create Field of Study
        </button>
      </form>
    </div>
  );
};

/**
 * Example 5: Job Role form with industry
 */
export const JobRoleFormExample: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    industry_id: undefined as number | undefined,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!formData.name) {
      newErrors.name = 'Name is required';
    }
    if (!formData.industry_id) {
      newErrors.industry_id = 'Industry is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
    } else {
      console.log('Form submitted:', formData);
      setErrors({});
    }
  };

  return (
    <div className="p-4 max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Job Role Name
            <span className="text-red-500 ml-1">*</span>
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => {
              setFormData({ ...formData, name: e.target.value });
              setErrors({ ...errors, name: '' });
            }}
            className="w-full border border-gray-300 rounded-lg py-2.5 px-3 text-sm"
            placeholder="e.g., Software Engineer"
          />
          {errors.name && (
            <p className="mt-1 text-sm text-red-600">{errors.name}</p>
          )}
        </div>

        <ParentSelect
          parentTable="industries"
          value={formData.industry_id}
          onChange={(value) => {
            setFormData({ ...formData, industry_id: value });
            setErrors({ ...errors, industry_id: '' });
          }}
          label="Industry"
          required
          error={errors.industry_id}
        />

        <button
          type="submit"
          className="w-full px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] font-medium"
        >
          Create Job Role
        </button>
      </form>
    </div>
  );
};
