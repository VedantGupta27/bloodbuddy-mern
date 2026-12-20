import React, { useEffect, useRef, useState } from 'react';
import { useApiIsLoaded, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, Search } from 'lucide-react';

function PlacesSuggestionsList({ query, onSelectPlace }) {
  const apiIsLoaded = useApiIsLoaded();
  const placesLib = useMapsLibrary('places');
  const [suggestions, setSuggestions] = useState([]);
  const sessionTokenRef = useRef(null);
  useEffect(() => {
    if (!apiIsLoaded || !placesLib || query.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new AutocompleteSessionToken();
    }
    const timer = setTimeout(() => {
      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: query,
        sessionToken: sessionTokenRef.current,
        includedPrimaryTypes: ['hospital', 'medical_clinic', 'health'],
      })
        .then((res) => {
          setSuggestions(res.suggestions || []);
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('OVER_QUERY_LIMIT') ||
            msg.toLowerCase().includes('quota')
          ) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setSuggestions([]);
        });
    }, 250);
    return () => clearTimeout(timer);
  }, [apiIsLoaded, placesLib, query]);
  const handleSelectGooglePlace = async (suggestion) => {
    if (!suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });
      const name = place.displayName || suggestion.placePrediction.text.text || query;
      const loc = place.location;
      if (loc) {
        onSelectPlace({
          hospitalName: name,
          lat: loc.lat(),
          lng: loc.lng(),
        });
      }
      sessionTokenRef.current = null;
      setSuggestions([]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('OVER_QUERY_LIMIT') ||
        msg.toLowerCase().includes('quota')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  };
  if (suggestions.length === 0) return null;
  return (
    <div className="border-b border-slate-100">
      <div className="bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-500">
        Google Places Hospital Results
      </div>
      {suggestions.slice(0, 4).map((s, idx) => (
        <button
          key={idx}
          type="button"
          onClick={() => void handleSelectGooglePlace(s)}
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-800 hover:bg-red-50"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-red-600" />
          <span className="truncate">{s.placePrediction?.text.text}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Component: HospitalAutocompleteInput
 * Purpose: Combines Google Places API New (`AutocompleteSuggestion` + `Place.fetchFields`)
 *          when Maps is active with instant seeded hospital selection.
 */
export function HospitalAutocompleteInput({ value, hospitals, mapsEnabled, onSelectHospital }) {
  const [query, setQuery] = useState(value);
  const [showDropdown, setShowDropdown] = useState(false);
  useEffect(() => {
    setQuery(value);
  }, [value]);
  return (
    <div className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setShowDropdown(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowDropdown(true);
          }}
          placeholder="Search hospital name or pick a verified venue below..."
          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/15"
        />
      </div>

      {showDropdown && (
        <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          {mapsEnabled && (
            <PlacesSuggestionsList
              query={query}
              onSelectPlace={(sel) => {
                setQuery(sel.hospitalName);
                onSelectHospital(sel);
                setShowDropdown(false);
              }}
            />
          )}

          <div>
            <div className="bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-500">
              Quick-Pick Seeded Hospitals (Jabalpur)
            </div>
            {hospitals.map((h) => (
              <button
                key={h.name}
                type="button"
                onClick={() => {
                  setQuery(h.name);
                  onSelectHospital({
                    hospitalName: h.name,
                    lat: h.lat,
                    lng: h.lng,
                  });
                  setShowDropdown(false);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-50"
              >
                <span className="truncate font-medium">{h.name}</span>
                <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                  {h.lat.toFixed(3)}, {h.lng.toFixed(3)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
