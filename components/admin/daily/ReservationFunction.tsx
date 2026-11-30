import { setDailyReservation } from "@/app/(app)/admin/daily/actions";
import { AdminForm } from "../admin-form";
import { ConfirmSubmit } from "../confirm-submit";
import { DailyEmployee } from "@/lib/data/admin-daily";

export default function ReservationAction({
  employee,
  date,
  canReserve,
}: {
  employee: DailyEmployee;
  date: string;
  canReserve: boolean;
}) {
  if (employee.reservationId) {
    return (
      <AdminForm
        action={setDailyReservation}
        submitSlot={
          <ConfirmSubmit
            message={`رزرو «${employee.name}» برای این روز لغو شود؟`}
          >
            لغو رزرو
          </ConfirmSubmit>
        }
      >
        <input type="hidden" name="user_id" value={employee.userId} />
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="action" value="cancel" />
      </AdminForm>
    );
  }

  return (
    <AdminForm
      action={setDailyReservation}
      submitSlot={
        <button
          type="submit"
          disabled={!canReserve}
          className="rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary transition hover:bg-primary/20 disabled:pointer-events-none disabled:opacity-50"
        >
          رزرو غذا
        </button>
      }
    >
      <input type="hidden" name="user_id" value={employee.userId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="action" value="reserve" />
    </AdminForm>
  );
}
