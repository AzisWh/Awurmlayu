import RecurringScheduleForm from './form';

export default function CreateRecurringSchedule(props: {
    communities: { id: number; name: string }[];
    selectedCommunity?: number | string;
}) {
    return <RecurringScheduleForm {...props} />;
}
