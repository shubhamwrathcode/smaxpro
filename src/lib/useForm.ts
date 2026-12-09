import { useState } from 'react';

type FieldValue = string | boolean;
type Errors = Record<string, string>;

/**
 * Same helper as the website: values, per-field errors, submit state and a server error.
 * validate(values) returns { field: message }.
 */
export function useForm<V extends Record<string, FieldValue>>(
  initialValues: V,
  validate: (values: V) => Errors,
) {
  const [values, setValues] = useState<V>(initialValues);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<any>(null);

  function setField<K extends keyof V>(name: K, value: V[K]) {
    setValues(prev => {
      const next = { ...prev, [name]: value };
      if (submitted) setErrors(validate(next));
      return next;
    });
  }

  function bind(name: keyof V & string) {
    return {
      name,
      value: String(values[name] ?? ''),
      error: errors[name],
      onChangeText: (text: string) => setField(name, text as V[typeof name]),
    };
  }

  function handleSubmit(onValid: (values: V) => Promise<void>) {
    return async () => {
      setSubmitted(true);
      setServerError(null);
      const errs = validate(values);
      setErrors(errs);
      const first = Object.keys(errs)[0];
      if (first) return first;
      setSubmitting(true);
      try {
        await onValid(values);
        return null;
      } catch (err: any) {
        if (err && err.fields) setErrors(prev => ({ ...prev, ...err.fields }));
        setServerError(err);
        return null;
      } finally {
        setSubmitting(false);
      }
    };
  }

  return { values, setValues, setField, errors, setErrors, bind, handleSubmit, submitting, serverError, setServerError };
}
