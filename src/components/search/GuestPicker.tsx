import { Counter, Select } from '@/components/ui/form';
import { CHILD_MAX_AGE, FREE_CHILD_AGE } from '@/services/pricing';

export interface GuestValue {
  adults: number;
  childAges: number[];
  rooms?: number;
}

/** Chọn số khách, tuổi từng trẻ (để tính giá đúng) và số phòng / cabin. */
export function GuestPicker({ value, onChange, roomsLabel, maxAdults = 30, maxChildren = 10 }: { value: GuestValue; onChange: (v: GuestValue) => void; roomsLabel?: string; maxAdults?: number; maxChildren?: number }) {
  const setChildren = (n: number) => {
    const ages = value.childAges.slice(0, n);
    while (ages.length < n) ages.push(6);
    onChange({ ...value, childAges: ages });
  };
  return (
    <div className="divide-y divide-line">
      <Counter label="Người lớn" description="Từ 12 tuổi" value={value.adults} min={1} max={maxAdults} onChange={(adults) => onChange({ ...value, adults })} />
      <div>
        <Counter label="Trẻ em" description={`Dưới 12 tuổi · dưới ${FREE_CHILD_AGE} tuổi thường được miễn phí`} value={value.childAges.length} max={maxChildren} onChange={setChildren} />
        {value.childAges.length > 0 && (
          <div className="grid grid-cols-2 gap-3 pb-4">
            {value.childAges.map((age, i) => (
              <label key={i} className="block text-[13px] text-muted">
                Tuổi trẻ {i + 1}
                <Select
                  className="mt-1"
                  value={String(age)}
                  onChange={(e) => {
                    const ages = [...value.childAges];
                    ages[i] = Number(e.target.value);
                    onChange({ ...value, childAges: ages });
                  }}
                >
                  {Array.from({ length: CHILD_MAX_AGE + 1 }, (_, a) => (
                    <option key={a} value={a}>
                      {a === 0 ? 'Dưới 1 tuổi' : `${a} tuổi`}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
            <p className="col-span-2 text-[12.5px] text-subtle">Tuổi của trẻ tại ngày sử dụng dịch vụ, dùng để tính phụ thu chính xác.</p>
          </div>
        )}
      </div>
      {roomsLabel && value.rooms !== undefined && <Counter label={roomsLabel} value={value.rooms} min={1} max={10} onChange={(rooms) => onChange({ ...value, rooms })} />}
    </div>
  );
}

export function guestSummary(v: GuestValue, roomsLabel?: string): string {
  const parts = [`${v.adults} người lớn`];
  if (v.childAges.length) parts.push(`${v.childAges.length} trẻ em`);
  if (roomsLabel && v.rooms) parts.push(`${v.rooms} ${roomsLabel.toLowerCase()}`);
  return parts.join(', ');
}
