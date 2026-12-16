<?php

namespace App\Enums;

enum RunningScheduleStatus: string
{
    case Scheduled = 'scheduled';
    case Cancelled = 'cancelled';
    case Completed = 'completed';
}
