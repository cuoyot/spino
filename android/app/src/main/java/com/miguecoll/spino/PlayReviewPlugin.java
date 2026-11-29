package com.miguecoll.spino;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewManagerFactory;

@CapacitorPlugin(name = "PlayReview")
public class PlayReviewPlugin extends Plugin {
    @PluginMethod
    public void requestReview(PluginCall call) {
        var activity = getActivity();
        var manager = ReviewManagerFactory.create(activity);
        manager.requestReviewFlow().addOnCompleteListener(activity, request -> {
            if (!request.isSuccessful() || activity.isFinishing()) {
                call.resolve();
                return;
            }
            manager.launchReviewFlow(activity, request.getResult())
                .addOnCompleteListener(task -> call.resolve());
        });
    }
}
