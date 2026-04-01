
INSERT INTO storage.buckets (id, name, public) VALUES ('notebook-images', 'notebook-images', true);

CREATE POLICY "Users can upload notebook images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'notebook-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can view notebook images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'notebook-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Anyone can view notebook images"
ON storage.objects FOR SELECT TO anon
USING (bucket_id = 'notebook-images');

CREATE POLICY "Users can delete own notebook images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'notebook-images' AND (storage.foldername(name))[1] = auth.uid()::text);
