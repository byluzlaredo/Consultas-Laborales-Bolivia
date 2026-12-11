import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordInput({
  className = '',
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement>): JSX.Element {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...inputProps}
        type={isVisible ? 'text' : 'password'}
        className={`${className} pr-10`}
      />
      <button
        type="button"
        aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={isVisible}
        onClick={() => setIsVisible((visible) => !visible)}
        className="absolute inset-y-0 right-0 inline-flex items-center px-3 text-slate-500 transition hover:text-[#1F4E34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E34]"
      >
        {isVisible
          ? <EyeOff aria-hidden="true" size={18} />
          : <Eye aria-hidden="true" size={18} />}
      </button>
    </div>
  );
}
