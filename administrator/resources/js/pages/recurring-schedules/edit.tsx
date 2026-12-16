import RecurringScheduleForm from './form';

export default function EditRecurringSchedule(props: {
    template: Parameters<typeof RecurringScheduleForm>[0]['template'];
}) {
    return <RecurringScheduleForm template={props.template} />;
}
