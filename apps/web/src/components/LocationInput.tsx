import { useEffect, useState } from 'react';
import { searchAddresses, type AddressSuggestion } from '../services/maps';

interface LocationInputProps {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  value: string;
  tone: 'start' | 'end';
  error?: string;
  onChange: (value: string) => void;
  onSelect: (value: string) => void;
}

export function LocationInput({
  id,
  name,
  label,
  placeholder,
  value,
  tone,
  error,
  onChange,
  onSelect,
}: LocationInputProps) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [focused, setFocused] = useState(false);
  const [serviceError, setServiceError] = useState('');
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  function selectSuggestion(suggestion: AddressSuggestion) {
    onChange(suggestion.label);
    onSelect(suggestion.label);
    setSuggestions([]);
    setActiveIndex(-1);
    setFocused(false);
    setServiceError('');
  }

  useEffect(() => {
    const query = value.trim();
    if (!focused || query.length < 3) {
      setSuggestions([]);
      setSearching(false);
      setServiceError('');
      return;
    }
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearching(true);
      try {
        const result = await searchAddresses(query, controller.signal);
        if (active) {
          setSuggestions(result);
          setServiceError('');
        }
      } catch {
        if (active) {
          setSuggestions([]);
          setServiceError('Address suggestions are temporarily unavailable. Please try again.');
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 450);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [focused, value]);

  const feedback = error || serviceError || (
    focused && searching
      ? 'Finding nearby addresses…'
      : focused && value.trim().length >= 3 && suggestions.length === 0
        ? 'No close address matches. Try adding a town or postcode.'
        : ''
  );
  const hasError = Boolean(error || serviceError);

  return (
    <div
      className={`field location-field location-field--${tone}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <label className="field__label" htmlFor={id}>
        {label} <span className="field__required" aria-hidden="true">*</span>
      </label>
      <span className="field__control">
        <svg
          className={`field__pin-icon field__pin-icon--${tone}`}
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M12 22s8-7.2 8-13a8 8 0 1 0-16 0c0 5.8 8 13 8 13Z" fill="currentColor" />
          <circle cx="12" cy="9" r="2.75" fill="white" />
        </svg>
        <input
          id={id}
          name={name}
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onFocus={() => setFocused(true)}
          onClick={() => setFocused(true)}
          onChange={(event) => {
            setFocused(true);
            setSuggestions([]);
            setActiveIndex(-1);
            setServiceError('');
            onChange(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setFocused(false);
              setActiveIndex(-1);
            } else if (focused && suggestions.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
              event.preventDefault();
              const direction = event.key === 'ArrowDown' ? 1 : -1;
              setActiveIndex((index) => index < 0
                ? direction > 0 ? 0 : suggestions.length - 1
                : (index + direction + suggestions.length) % suggestions.length);
            } else if (focused && suggestions.length && event.key === 'Enter') {
              event.preventDefault();
              selectSuggestion(suggestions[activeIndex < 0 ? 0 : activeIndex]);
            }
          }}
          required
          role="combobox"
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-feedback`}
          aria-autocomplete="list"
          aria-expanded={focused && suggestions.length > 0}
          aria-controls={`${id}-suggestions`}
          aria-activedescendant={focused && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        />
      </span>
      {focused && suggestions.length > 0 && (
        <div className="location-suggestions" id={`${id}-suggestions`} role="listbox">
          {suggestions.map((suggestion, index) => (
            <button
              type="button"
              key={`${suggestion.id}-${index}`}
              id={`${id}-option-${index}`}
              role="option"
              tabIndex={-1}
              aria-selected={index === activeIndex}
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectSuggestion(suggestion)}
            >
              <span aria-hidden="true">⌖</span>
              {suggestion.label}
            </button>
          ))}
        </div>
      )}
      <small
        className={`location-field__feedback${hasError ? ' location-field__feedback--error' : ''}`}
        id={`${id}-feedback`}
        role={error ? 'alert' : 'status'}
        aria-live={error ? 'assertive' : 'polite'}
      >
        {feedback}
      </small>
    </div>
  );
}
