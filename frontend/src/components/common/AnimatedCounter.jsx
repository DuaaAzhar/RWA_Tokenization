import { useEffect, useState, useRef } from 'react';
import { motion, useInView, useSpring, useTransform } from 'framer-motion';

export default function AnimatedCounter({
  value,
  duration = 2,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
  formatFn = null,
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-50px' });
  const [displayValue, setDisplayValue] = useState(0);

  // Parse the value - handle both numbers and strings
  const numericValue = typeof value === 'string'
    ? parseFloat(value.replace(/[^0-9.-]/g, '')) || 0
    : value || 0;

  const springValue = useSpring(0, {
    duration: duration * 1000,
    bounce: 0,
  });

  const transformedValue = useTransform(springValue, (latest) => {
    if (formatFn) {
      return formatFn(latest);
    }
    return latest.toFixed(decimals);
  });

  useEffect(() => {
    if (isInView) {
      springValue.set(numericValue);
    }
  }, [isInView, numericValue, springValue]);

  useEffect(() => {
    const unsubscribe = transformedValue.on('change', (v) => {
      setDisplayValue(v);
    });
    return unsubscribe;
  }, [transformedValue]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}

// Pre-configured variants for common use cases
export function CurrencyCounter({ value, className = '' }) {
  const numericValue = typeof value === 'string'
    ? parseFloat(value.replace(/[^0-9.-]/g, '')) || 0
    : value || 0;

  const formatCurrency = (val) => {
    if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    if (val >= 1e3) return `$${(val / 1e3).toFixed(2)}K`;
    return `$${val.toFixed(2)}`;
  };

  return (
    <AnimatedCounter
      value={numericValue}
      formatFn={formatCurrency}
      className={className}
    />
  );
}

export function PercentageCounter({ value, className = '' }) {
  return (
    <AnimatedCounter
      value={value}
      suffix="%"
      decimals={2}
      className={className}
    />
  );
}

export function IntegerCounter({ value, className = '' }) {
  return (
    <AnimatedCounter
      value={value}
      decimals={0}
      className={className}
    />
  );
}
