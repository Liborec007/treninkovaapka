package cz.treninkovaapka.app;

import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.datatypes.DistanceRecord;
import android.health.connect.datatypes.ExerciseSessionRecord;
import android.health.connect.datatypes.ExerciseSessionType;
import android.health.connect.datatypes.HeartRateRecord;
import android.health.connect.datatypes.Metadata;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.units.Length;
import android.os.OutcomeReceiver;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Vloží do Health Connect běh a posilovnu, jako by je poslaly hodinky. */
@RunWith(AndroidJUnit4.class)
public class VlozTreninky {

    private static void add(List<Record> out, Instant start, int minutes, int type, int bpm, double metres) {
        Metadata meta = new Metadata.Builder().build();
        Instant end = start.plus(minutes, ChronoUnit.MINUTES);
        out.add(new ExerciseSessionRecord.Builder(meta, start, end, type).build());
        List<HeartRateRecord.HeartRateSample> beats = new ArrayList<>();
        for (int i = 0; i < minutes; i++) beats.add(new HeartRateRecord.HeartRateSample(bpm + i % 3, start.plus(i, ChronoUnit.MINUTES)));
        out.add(new HeartRateRecord.Builder(meta, start, end, beats).build());
        if (metres > 0) out.add(new DistanceRecord.Builder(meta, start, end, Length.fromMeters(metres)).build());
    }

    @Test
    public void vloz() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        Instant now = Instant.now().truncatedTo(ChronoUnit.HOURS);
        List<Record> records = new ArrayList<>();
        add(records, now.minus(50, ChronoUnit.HOURS), 30, ExerciseSessionType.EXERCISE_SESSION_TYPE_RUNNING, 150, 5000);
        add(records, now.minus(26, ChronoUnit.HOURS), 50, ExerciseSessionType.EXERCISE_SESSION_TYPE_STRENGTH_TRAINING, 110, 0);
        CountDownLatch done = new CountDownLatch(1);
        HealthConnectException[] failed = new HealthConnectException[1];
        context.getSystemService(HealthConnectManager.class).insertRecords(records, Executors.newSingleThreadExecutor(), new OutcomeReceiver<InsertRecordsResponse, HealthConnectException>() {
            @Override
            public void onResult(InsertRecordsResponse response) {
                done.countDown();
            }

            @Override
            public void onError(HealthConnectException error) {
                failed[0] = error;
                done.countDown();
            }
        });
        assertTrue(done.await(20, TimeUnit.SECONDS));
        assertNull(failed[0]);
    }
}
