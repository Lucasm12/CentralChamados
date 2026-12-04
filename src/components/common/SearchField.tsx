import { SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface SearchFieldProps {
  id: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

/** Campo de busca para a faixa azul do topo da página. */
export function SearchField({
  id,
  value,
  placeholder,
  onChange,
}: SearchFieldProps) {
  return (
    <div className="grid max-w-lg gap-1.5">
      <Label htmlFor={id} className="text-white">
        Buscar
      </Label>
      <div className="relative">
        <SearchIcon
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          id={id}
          type="search"
          className="h-11 border-transparent bg-white pl-10 shadow-sm md:h-11"
          placeholder={placeholder}
          value={value}
          maxLength={100}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}
