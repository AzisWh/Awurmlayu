import ScheduleForm from './form';

export default function CreateSchedule(props: {
    communities: { id: number; name: string }[];
    selectedCommunity?: number | string;
}) {
    return <ScheduleForm {...props} />;
}
