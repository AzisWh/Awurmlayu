import ScheduleForm from './form';

export default function EditSchedule(props: {
    schedule: Parameters<typeof ScheduleForm>[0]['schedule'];
}) {
    return <ScheduleForm schedule={props.schedule} />;
}
